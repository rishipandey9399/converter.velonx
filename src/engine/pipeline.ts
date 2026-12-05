import { aesEncryptBytes, hashAllAlgorithms } from '../lib/crypto';
import { buildOutputFileName } from '../lib/format';
import { detectFileFormat, formatHexDump } from '../lib/magic-bytes';
import { saveRecentConversion } from '../lib/storage';
import { convertArchiveBlob, createZipFromFiles, decompressGzip, extractZipEntries } from './adapters/archive.adapter';
import { convertDataBlob } from './adapters/data.adapter';
import { convertDocBlob } from './adapters/doc.adapter';
import { convertMediaWithFfmpeg } from './adapters/ffmpeg.adapter';
import { convertGeoBlob } from './adapters/geo.adapter';
import { convertHeicBlob } from './adapters/heic.adapter';
import { renderImageBlob } from './adapters/image.adapter';
import {
  compressPdfBlob,
  convertPdfStep,
  imagesToPdf,
  mergePdfBlobs,
  rotatePdfBlob,
  splitPdfBlob,
} from './adapters/pdf.adapter';
import { convertSubtitleBlob } from './adapters/subtitle.adapter';
import { findConversionPath } from './graph';
import { FORMAT_META } from './registry';
import type {
  ActionId,
  BatchConversionResult,
  ConversionArtifact,
  ConversionEdge,
  ConversionOptions,
  FormatId,
} from './types';

async function runSingleEdge(
  blob: Blob,
  filename: string,
  edge: ConversionEdge,
  options: ConversionOptions,
  onProgress?: (p: number) => void,
): Promise<{ blob: Blob; thumbnailDataUrl?: string }> {
  switch (edge.adapter) {
    case 'image':
      return renderImageBlob(blob, edge.from, edge.to, options);
    case 'heic':
      return { blob: await convertHeicBlob(blob, edge.to, options.quality ?? 0.88) };
    case 'pdf':
      return { blob: await convertPdfStep(blob, edge.from, edge.to, options) };
    case 'data':
      return { blob: await convertDataBlob(blob, edge.from, edge.to) };
    case 'doc':
      return { blob: await convertDocBlob(blob, edge.from, edge.to) };
    case 'subtitle':
      return { blob: await convertSubtitleBlob(blob, edge.from, edge.to) };
    case 'archive':
      return { blob: await convertArchiveBlob(blob, filename, edge.from, edge.to) };
    case 'geo':
      return { blob: await convertGeoBlob(blob, edge.from, edge.to) };
    case 'ffmpeg':
      return { blob: await convertMediaWithFfmpeg(blob, edge.from, edge.to, options, onProgress) };
  }
}

export async function convertFileToFormat(
  file: File,
  targetFormat: FormatId,
  options: ConversionOptions = {},
  onProgress?: (p: number) => void,
): Promise<ConversionArtifact> {
  const detected = await detectFileFormat(file);
  if (detected.format === 'unknown') {
    throw new Error(`Could not determine format of "${file.name}".`);
  }

  const from = detected.format;
  if (from === targetFormat) {
    // Allow same-format re-encoding / compression / resize for images & PDF
    if (FORMAT_META[from].category === 'image') {
      const { blob, thumbnailDataUrl } = await renderImageBlob(file, from, targetFormat, options);
      const outName = buildOutputFileName(file.name, targetFormat, options.filenameTemplate, options.presetName);
      onProgress?.(1);
      return {
        blob,
        filename: outName,
        format: targetFormat,
        mime: blob.type,
        route: [from.toUpperCase(), targetFormat.toUpperCase()],
        thumbnailDataUrl,
        suggestedToolId: FORMAT_META[targetFormat].suggestedToolId,
      };
    }
    if (from === 'pdf') {
      const blob = await compressPdfBlob(file);
      const outName = buildOutputFileName(file.name, 'pdf', options.filenameTemplate, options.presetName);
      onProgress?.(1);
      return {
        blob,
        filename: outName,
        format: 'pdf',
        mime: 'application/pdf',
        route: ['PDF', 'PDF (Compact)'],
        suggestedToolId: 'pdf-split',
      };
    }
  }

  const route = findConversionPath(from, targetFormat);
  if (!route) {
    throw new Error(`No conversion path from ${from.toUpperCase()} to ${targetFormat.toUpperCase()}.`);
  }

  let currentBlob: Blob = file;
  let thumb: string | undefined;
  const totalSteps = Math.max(1, route.steps.length);

  for (let i = 0; i < route.steps.length; i++) {
    const step = route.steps[i];
    const res = await runSingleEdge(currentBlob, file.name, step, options, (p) => {
      onProgress?.((i + p) / totalSteps);
    });
    currentBlob = res.blob;
    if (res.thumbnailDataUrl) thumb = res.thumbnailDataUrl;
    onProgress?.((i + 1) / totalSteps);
  }

  const outExt = currentBlob.type === 'application/zip' && targetFormat !== 'zip' && targetFormat !== 'cbz'
    ? 'zip'
    : FORMAT_META[targetFormat].extension;
  const outName = buildOutputFileName(file.name, outExt, options.filenameTemplate, options.presetName);
  const routeLabels = route.formats.map((f) => FORMAT_META[f].label);

  const artifact: ConversionArtifact = {
    blob: currentBlob,
    filename: outName,
    format: targetFormat,
    mime: currentBlob.type || FORMAT_META[targetFormat].mime,
    route: routeLabels,
    thumbnailDataUrl: thumb,
    suggestedToolId: FORMAT_META[targetFormat].suggestedToolId,
  };

  await saveRecentConversion({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    sourceName: file.name,
    sourceFormat: from.toUpperCase(),
    sourceBytes: file.size,
    targetName: outName,
    targetFormat: targetFormat.toUpperCase(),
    targetBytes: currentBlob.size,
    route: routeLabels,
    createdAt: Date.now(),
    thumbnailDataUrl: thumb,
    blob: currentBlob,
    suggestedToolId: artifact.suggestedToolId,
  });

  return artifact;
}

export async function runBatchConversion(
  files: File[],
  target: { targetFormat?: FormatId; action?: ActionId },
  options: ConversionOptions = {},
  onProgress?: (p: number, label: string) => void,
): Promise<BatchConversionResult> {
  const start = performance.now();
  const totalSourceBytes = files.reduce((a, f) => a + f.size, 0);
  const artifacts: ConversionArtifact[] = [];

  if (target.action === 'archive-zip') {
    onProgress?.(0.3, `Packing ${files.length} file(s) into ZIP...`);
    const zipBlob = await createZipFromFiles(files.map((f) => ({ name: f.name, blob: f })));
    const baseName = files.length === 1 ? `${files[0].name}.zip` : `converter-bundle-${Date.now()}.zip`;
    onProgress?.(1, 'Done');
    const artifact: ConversionArtifact = {
      blob: zipBlob,
      filename: baseName,
      format: 'zip',
      mime: 'application/zip',
      route: ['FILES', 'ZIP'],
      suggestedToolId: 'zip-studio',
    };
    await saveRecentConversion({
      id: `${Date.now()}-zip`,
      sourceName: files.length === 1 ? files[0].name : `${files.length} files`,
      sourceFormat: 'FILES',
      sourceBytes: totalSourceBytes,
      targetName: baseName,
      targetFormat: 'ZIP',
      targetBytes: zipBlob.size,
      route: ['FILES', 'ZIP'],
      createdAt: Date.now(),
      blob: zipBlob,
      suggestedToolId: 'zip-studio',
    });
    return {
      artifacts: [artifact],
      totalSourceBytes,
      totalOutputBytes: zipBlob.size,
      durationMs: performance.now() - start,
    };
  }

  if (target.action === 'pdf-merge') {
    onProgress?.(0.3, 'Merging PDFs...');
    const merged = await mergePdfBlobs(files);
    const outName = `merged-${Date.now()}.pdf`;
    onProgress?.(1, 'Done');
    const artifact: ConversionArtifact = {
      blob: merged,
      filename: outName,
      format: 'pdf',
      mime: 'application/pdf',
      route: ['PDFs', 'MERGED PDF'],
      suggestedToolId: 'pdf-merge',
    };
    await saveRecentConversion({
      id: `${Date.now()}-merge`,
      sourceName: `${files.length} PDFs`,
      sourceFormat: 'PDF',
      sourceBytes: totalSourceBytes,
      targetName: outName,
      targetFormat: 'PDF',
      targetBytes: merged.size,
      route: ['PDF', 'MERGE'],
      createdAt: Date.now(),
      blob: merged,
      suggestedToolId: 'pdf-merge',
    });
    return {
      artifacts: [artifact],
      totalSourceBytes,
      totalOutputBytes: merged.size,
      durationMs: performance.now() - start,
    };
  }

  if (target.targetFormat === 'pdf' && files.length > 1) {
    const detections = await Promise.all(files.map((f) => detectFileFormat(f)));
    if (detections.every((d) => d.format !== 'unknown' && FORMAT_META[d.format].category === 'image')) {
      onProgress?.(0.4, 'Building multi-page PDF...');
      const pdfBlob = await imagesToPdf(files);
      const outName = `images-${Date.now()}.pdf`;
      onProgress?.(1, 'Done');
      const artifact: ConversionArtifact = {
        blob: pdfBlob,
        filename: outName,
        format: 'pdf',
        mime: 'application/pdf',
        route: ['IMAGES', 'PDF'],
        suggestedToolId: 'images-to-pdf',
      };
      return {
        artifacts: [artifact],
        totalSourceBytes,
        totalOutputBytes: pdfBlob.size,
        durationMs: performance.now() - start,
      };
    }
  }

  // Per-file action / conversion loop (concurrency 3 for Tier-1, 1 for FFmpeg)
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const progressSlice = (p: number) => onProgress?.((i + p) / files.length, `Processing ${file.name}...`);

    if (target.targetFormat) {
      const art = await convertFileToFormat(file, target.targetFormat, options, progressSlice);
      artifacts.push(art);
      continue;
    }

    const detected = await detectFileFormat(file);
    const fmt = detected.format === 'unknown' ? 'txt' : detected.format;

    if (target.action === 'grayscale' || target.action === 'resize' || target.action === 'compress') {
      if (FORMAT_META[fmt].category === 'image') {
        const outFmt = fmt === 'svg' || fmt === 'gif' || fmt === 'ico' ? 'png' : fmt;
        const mergedOpts: ConversionOptions = {
          ...options,
          grayscale: target.action === 'grayscale' ? true : options.grayscale,
          maxWidth: target.action === 'resize' ? options.maxWidth ?? 800 : options.maxWidth,
          quality: target.action === 'compress' ? options.quality ?? 0.72 : options.quality,
        };
        const art = await convertFileToFormat(file, outFmt, mergedOpts, progressSlice);
        artifacts.push(art);
      } else if (fmt === 'pdf' && target.action === 'compress') {
        const comp = await compressPdfBlob(file);
        artifacts.push({
          blob: comp,
          filename: buildOutputFileName(file.name, 'pdf', '{name}_compact.{ext}'),
          format: 'pdf',
          mime: 'application/pdf',
          route: ['PDF', 'COMPACT'],
          suggestedToolId: 'pdf-split',
        });
      }
    } else if (target.action === 'pdf-rotate' && fmt === 'pdf') {
      const rot = await rotatePdfBlob(file, options.pdfRotateDeg ?? 90);
      artifacts.push({
        blob: rot,
        filename: buildOutputFileName(file.name, 'pdf', '{name}_rotated.{ext}'),
        format: 'pdf',
        mime: 'application/pdf',
        route: ['PDF', 'ROTATE 90°'],
        suggestedToolId: 'pdf-rotate',
      });
    } else if (target.action === 'pdf-split' && fmt === 'pdf') {
      const pages = await splitPdfBlob(file, options.pdfPages);
      const zip = await createZipFromFiles(
        pages.map((p, idx) => ({ name: `page-${String(idx + 1).padStart(3, '0')}.pdf`, blob: p })),
      );
      artifacts.push({
        blob: zip,
        filename: buildOutputFileName(file.name, 'zip', '{name}_pages.{ext}'),
        format: 'zip',
        mime: 'application/zip',
        route: ['PDF', 'SPLIT ZIP'],
        suggestedToolId: 'pdf-split',
      });
    } else if (target.action === 'archive-extract' && fmt === 'gz') {
      const plain = await decompressGzip(file);
      const outName = file.name.toLowerCase().endsWith('.gz') ? file.name.slice(0, -3) || 'extracted' : `${file.name}.out`;
      artifacts.push({
        blob: plain,
        filename: outName,
        format: 'file',
        mime: plain.type,
        route: ['GZ', 'EXTRACT'],
        suggestedToolId: 'file-inspector',
      });
    } else if (target.action === 'archive-extract' && (fmt === 'zip' || fmt === 'cbz')) {
      const entries = await extractZipEntries(file);
      for (const entry of entries) {
        artifacts.push({
          blob: entry.blob,
          filename: entry.name.split('/').pop() || entry.name,
          format: 'file',
          mime: entry.blob.type || 'application/octet-stream',
          route: [fmt.toUpperCase(), 'EXTRACT'],
          suggestedToolId: 'zip-studio',
        });
      }
    } else if (target.action === 'to-base64') {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let bin = '';
      for (let k = 0; k < bytes.length; k++) bin += String.fromCharCode(bytes[k]);
      const dataUri = `data:${file.type || 'application/octet-stream'};base64,${btoa(bin)}`;
      const txtBlob = new Blob([dataUri], { type: 'text/plain;charset=utf-8' });
      artifacts.push({
        blob: txtBlob,
        filename: `${file.name}.base64.txt`,
        format: 'txt',
        mime: 'text/plain',
        route: [fmt.toUpperCase(), 'BASE64'],
        suggestedToolId: 'image-base64',
      });
    } else if (target.action === 'hash-file') {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const hashes = await hashAllAlgorithms(bytes);
      const report = [
        `File: ${file.name} (${file.size} bytes)`,
        `Detected: ${detected.format.toUpperCase()} (${detected.details})`,
        '',
        ...Object.entries(hashes).map(([alg, val]) => `${alg.padEnd(8)} ${val}`),
      ].join('\n');
      artifacts.push({
        blob: new Blob([report], { type: 'text/plain;charset=utf-8' }),
        filename: `${file.name}.hashes.txt`,
        format: 'txt',
        mime: 'text/plain',
        route: [fmt.toUpperCase(), 'HASHES'],
        suggestedToolId: 'hash-generator',
      });
    } else if (target.action === 'inspect-hex') {
      const bytes = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
      const lines = formatHexDump(bytes, 1024);
      const report = [
        `File: ${file.name} (${file.size} bytes)`,
        `Signature: ${detected.details}`,
        '',
        ...lines.map((l) => `${l.offset}  ${l.hex}  |${l.ascii}|`),
      ].join('\n');
      artifacts.push({
        blob: new Blob([report], { type: 'text/plain;charset=utf-8' }),
        filename: `${file.name}.hex.txt`,
        format: 'txt',
        mime: 'text/plain',
        route: [fmt.toUpperCase(), 'HEX'],
        suggestedToolId: 'file-inspector',
      });
    } else if (target.action === 'aes-encrypt') {
      const password = options.aesPassword;
      if (!password) throw new Error('Passphrase is required for AES-256-GCM encryption.');
      const encrypted = await aesEncryptBytes(new Uint8Array(await file.arrayBuffer()), password);
      artifacts.push({
        blob: new Blob([encrypted.slice().buffer], { type: 'application/octet-stream' }),
        filename: `${file.name}.vxe`,
        format: 'vxe',
        mime: 'application/octet-stream',
        route: [fmt.toUpperCase(), 'AES-256-GCM'],
        suggestedToolId: 'aes-encrypt',
      });
    }
    progressSlice(1);
  }

  if (artifacts.length === 0) {
    throw new Error(
      `Action "${target.action ?? target.targetFormat ?? 'convert'}" is not supported for the selected file type.`,
    );
  }

  let bundledZip: ConversionArtifact | undefined;
  if (artifacts.length > 1) {
    const zipBlob = await createZipFromFiles(artifacts.map((a) => ({ name: a.filename, blob: a.blob })));
    bundledZip = {
      blob: zipBlob,
      filename: `converter-batch-${Date.now()}.zip`,
      format: 'zip',
      mime: 'application/zip',
      route: ['BATCH', 'ZIP'],
    };
  }

  return {
    artifacts,
    bundledZip,
    totalSourceBytes,
    totalOutputBytes: artifacts.reduce((a, x) => a + x.blob.size, 0),
    durationMs: performance.now() - start,
  };
}
