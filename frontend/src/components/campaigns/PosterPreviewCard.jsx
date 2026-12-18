import React, { useEffect, useState } from 'react';
import { Download, Image as ImageIcon, Trash2 } from 'lucide-react';
import * as posterApi from '../../api/posterApi';

export function PosterPreviewCard({ poster, onDownloadComplete, onDelete }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [loadingImg, setLoadingImg] = useState(true);
  const [imgError, setImgError] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let mounted = true;
    let objectUrl = null;

    async function load() {
      setLoadingImg(true);
      setImgError(false);
      try {
        objectUrl = await posterApi.fetchPosterBlobUrl(poster.id);
        if (mounted) {
          setBlobUrl(objectUrl);
        } else {
          URL.revokeObjectURL(objectUrl);
        }
      } catch {
        if (mounted) setImgError(true);
      } finally {
        if (mounted) setLoadingImg(false);
      }
    }

    load();
    return () => {
      mounted = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [poster.id]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await posterApi.downloadPosterFile(poster.id, poster.title);
      if (onDownloadComplete) onDownloadComplete(poster.id);
    } finally {
      setDownloading(false);
    }
  };

  const handleDelete = async () => {
    if (!onDelete) return;
    setDeleting(true);
    try {
      await onDelete(poster.id);
    } finally {
      setDeleting(false);
    }
  };

  const isFallback =
    poster.fallbackMode || poster.imageProvider === 'local-template-fallback';

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="relative flex aspect-[4/5] items-center justify-center bg-slate-100">
        {loadingImg ? (
          <span className="text-xs text-slate-500">Loading poster preview...</span>
        ) : imgError || !blobUrl ? (
          <div className="flex flex-col items-center gap-1 text-slate-400">
            <ImageIcon className="h-8 w-8" />
            <span className="text-xs">Preview unavailable</span>
          </div>
        ) : (
          <img
            src={blobUrl}
            alt={poster.title}
            className="h-full w-full object-contain"
          />
        )}

        <span className="absolute left-3 top-3 rounded-md bg-slate-900/80 px-2 py-0.5 text-[11px] font-semibold text-white">
          {poster.aspectRatio}
        </span>

        {isFallback && (
          <span className="absolute right-3 top-3 rounded-md bg-amber-100/95 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
            Local Template Mode
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <h4 className="truncate text-sm font-semibold text-slate-900">{poster.title}</h4>
          <p className="mt-1 text-xs text-slate-500">
            Downloads: <span className="font-medium text-slate-700">{poster.downloadCount || 0}</span>
            {poster.stylePreset ? ` • ${poster.stylePreset}` : ''}
          </p>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" />
            {downloading ? 'Downloading...' : 'Download Image'}
          </button>

          {onDelete && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              aria-label={`Delete poster ${poster.title}`}
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
