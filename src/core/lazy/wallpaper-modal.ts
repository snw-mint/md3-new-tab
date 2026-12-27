import { mountTemplate } from '../shared/dom-units';
import { globalState } from '../shared/state';
import { applyTranslations, t } from '../shared/i18n';
import {
  applyVideoWallpaper,
  clearWallpaper,
  extractDominantColor,
  getWallpaperFromDB,
  isVideoBlob,
  removeVideoWallpaper,
  setTrackedWallpaperObjectUrl,
  syncWallpaperVideoState,
  updateOverlay,
} from '../boot/wallpaper-render';
import { showWarningModal } from '../ui/modals';

const ACCEPTED_VIDEO_TYPES = ['video/mp4', 'video/webm'];

function isAcceptedVideoFile(file: File | Blob | null): boolean {
  return Boolean(file && ACCEPTED_VIDEO_TYPES.includes(file.type));
}

async function compressImageToWebP(file: File): Promise<{ blob: Blob; dominantColor: string }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(url);

      const canvas = document.createElement('canvas');
      let { width, height } = img;

      const MAX_WIDTH = 2560;
      const MAX_HEIGHT = 1440;

      if (width > height) {
        if (width > MAX_WIDTH) {
          height = Math.round((height * MAX_WIDTH) / width);
          width = MAX_WIDTH;
        }
      } else {
        if (height > MAX_HEIGHT) {
          width = Math.round((width * MAX_HEIGHT) / height);
          height = MAX_HEIGHT;
        }
      }

      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context not available'));
        return;
      }

      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      const dominantColor = extractDominantColor(img);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Failed to encode image as WebP'));
            return;
          }
          resolve({ blob, dominantColor });
        },
        'image/webp',
        0.85,
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image for compression'));
    };

    img.src = url;
  });
}

let isInitialized = false;
let pendingFile: File | null = null;
let pendingDelete = false;
let tempPreviewUrl: string | null = null;
let handleKeyDown: (e: KeyboardEvent) => void;

function setVideoPreviewSource(video: HTMLVideoElement | null, url: string): void {
  if (!video) return;
  video.classList.remove('hidden');
  video.addEventListener(
    'loadedmetadata',
    () => {
      const targetTime = Number.isFinite(video.duration) && video.duration > 0 ? Math.min(0.1, video.duration / 2) : 0;
      if (targetTime > 0) {
        video.currentTime = targetTime;
      }
      video.pause();
    },
    { once: true },
  );
  video.src = url;
}

function clearVideoPreview(video: HTMLVideoElement | null): void {
  if (!video) return;
  video.pause();
  video.removeAttribute('src');
  video.load();
  video.classList.add('hidden');
}

function revokePreviewUrl(): void {
  if (tempPreviewUrl) {
    URL.revokeObjectURL(tempPreviewUrl);
    tempPreviewUrl = null;
  }
}

function showPreviewMedia(url: string, isVideo: boolean): void {
  const dropzone = document.getElementById('wallpaperDropzone');
  const emptyState = document.getElementById('wallpaperDropzoneEmpty');
  const previewState = document.getElementById('wallpaperDropzonePreview');
  const previewThumb = document.getElementById('wallpaperPreviewThumb') as HTMLImageElement | null;
  const previewVideo = document.getElementById('wallpaperPreviewVideo') as HTMLVideoElement | null;

  if (isVideo) {
    if (previewThumb) {
      previewThumb.src = '';
      previewThumb.classList.add('hidden');
    }
    setVideoPreviewSource(previewVideo, url);
  } else {
    clearVideoPreview(previewVideo);
    if (previewThumb) {
      previewThumb.classList.remove('hidden');
      previewThumb.src = url;
    }
  }

  emptyState?.classList.add('hidden');
  previewState?.classList.remove('hidden');
  dropzone?.classList.add('has-media');
}

function showEmptyState(): void {
  const dropzone = document.getElementById('wallpaperDropzone');
  const emptyState = document.getElementById('wallpaperDropzoneEmpty');
  const previewState = document.getElementById('wallpaperDropzonePreview');
  const previewThumb = document.getElementById('wallpaperPreviewThumb') as HTMLImageElement | null;
  const previewVideo = document.getElementById('wallpaperPreviewVideo') as HTMLVideoElement | null;
  const fileInput = document.getElementById('wallpaperEditFileInput') as HTMLInputElement | null;

  if (previewThumb) {
    previewThumb.src = '';
    previewThumb.classList.remove('hidden');
  }
  clearVideoPreview(previewVideo);
  if (fileInput) {
    fileInput.value = '';
  }

  previewState?.classList.add('hidden');
  emptyState?.classList.remove('hidden');
  dropzone?.classList.remove('has-media');
}

function selectFile(file: File): void {
  const isVideo = isAcceptedVideoFile(file);
  if (!file.type.startsWith('image/') && !isVideo) return;

  pendingFile = file;
  pendingDelete = false;
  revokePreviewUrl();
  tempPreviewUrl = URL.createObjectURL(file);
  showPreviewMedia(tempPreviewUrl, isVideo);
}

function initModal(): void {
  if (isInitialized) return;
  isInitialized = true;

  const modal = document.getElementById('wallpaperEditModal');
  if (!modal) return;

  const dropzone = document.getElementById('wallpaperDropzone');
  const fileInput = document.getElementById('wallpaperEditFileInput') as HTMLInputElement | null;
  const editThumbBtn = document.getElementById('editWallpaperThumbBtn');
  const deleteThumbBtn = document.getElementById('deleteWallpaperThumbBtn');
  const cancelBtn = document.getElementById('closeWallpaperEditModalBtn');
  const saveBtn = document.getElementById('saveWallpaperEditModalBtn') as HTMLButtonElement | null;

  const closeModal = () => {
    modal.classList.remove('active');
    document.removeEventListener('keydown', handleKeyDown);
    const previewVideo = document.getElementById('wallpaperPreviewVideo') as HTMLVideoElement | null;
    clearVideoPreview(previewVideo);
    revokePreviewUrl();
    pendingFile = null;
    pendingDelete = false;
  };

  handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && modal.classList.contains('active')) {
      closeModal();
    }
  };

  cancelBtn?.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  dropzone?.addEventListener('click', () => {
    if (dropzone.classList.contains('has-media')) return;
    fileInput?.click();
  });

  fileInput?.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (file) {
      selectFile(file);
    }
  });

  editThumbBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    fileInput?.click();
  });

  deleteThumbBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    pendingFile = null;
    pendingDelete = true;
    revokePreviewUrl();
    showEmptyState();
  });

  dropzone?.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (dropzone.classList.contains('has-media')) return;
    dropzone.classList.add('drag-over');
  });

  dropzone?.addEventListener('dragleave', (e) => {
    if (!dropzone.contains(e.relatedTarget as Node)) {
      dropzone.classList.remove('drag-over');
    }
  });

  dropzone?.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('drag-over');
    if (dropzone.classList.contains('has-media')) return;
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      selectFile(file);
    }
  });

  saveBtn?.addEventListener('click', async () => {
    if (!pendingFile && !pendingDelete) {
      closeModal();
      return;
    }

    if (saveBtn) {
      saveBtn.disabled = true;
    }

    try {
      const { saveWallpaperToDB, deleteWallpaperFromDB } = await import('./wallpaper-storage');

      if (pendingDelete) {
        await deleteWallpaperFromDB('custom_wallpaper');
        globalState.current.wallpaperImage = '';
        globalState.current.wallpaperIsVideo = false;
        clearWallpaper();
      } else if (pendingFile) {
        if (isAcceptedVideoFile(pendingFile)) {
          await saveWallpaperToDB(pendingFile, 'custom_wallpaper');
          globalState.current.wallpaperEnabled = true;
          globalState.current.wallpaperProvider = 'upload';
          globalState.current.wallpaperImage = 'idb';
          globalState.current.wallpaperIsVideo = true;

          const blobUrl = URL.createObjectURL(pendingFile);
          applyVideoWallpaper(
            blobUrl,
            globalState.current.wallpaperOverlay,
            'upload',
            globalState.current.wallpaperOverlayInverted,
          );
        } else {
          const { blob, dominantColor } = await compressImageToWebP(pendingFile);
          await saveWallpaperToDB(blob, 'custom_wallpaper');
          globalState.current.wallpaperEnabled = true;
          globalState.current.wallpaperProvider = 'upload';
          globalState.current.wallpaperImage = 'idb';
          globalState.current.wallpaperColor = dominantColor;
          globalState.current.wallpaperIsVideo = false;

          removeVideoWallpaper();
          syncWallpaperVideoState(false);

          const blobUrl = URL.createObjectURL(blob);
          setTrackedWallpaperObjectUrl(blobUrl);
          const wallpaperLayer = document.getElementById('wallpaperLayer');
          if (wallpaperLayer) {
            wallpaperLayer.style.backgroundImage = `url('${blobUrl}')`;
          }
          updateOverlay(
            globalState.current.wallpaperOverlay,
            globalState.current.wallpaperEnabled,
            globalState.current.wallpaperOverlayInverted,
          );
          requestAnimationFrame(() => {
            document.body.classList.add('has-wallpaper');
          });
        }
      }

      closeModal();
    } catch (error) {
      console.error('Failed to save wallpaper:', error);
      showWarningModal({
        title: t('wallpaperDbErrorTitle', 'Storage Error'),
        messageHtml: t(
          'wallpaperDbErrorDesc',
          'Failed to save the wallpaper in IndexedDB. Your browser storage might be full or restricted.',
        ),
        confirmText: t('btnConfirm', 'Confirm'),
        onConfirm: () => {},
      });
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
      }
    }
  });
}

export async function openWallpaperEditModal(): Promise<void> {
  mountTemplate('tpl-wallpaper-edit-modal');

  const modal = document.getElementById('wallpaperEditModal');
  if (!modal) return;

  initModal();
  applyTranslations(modal);

  revokePreviewUrl();
  pendingFile = null;
  pendingDelete = false;

  const blob = await getWallpaperFromDB('custom_wallpaper');
  if (blob) {
    tempPreviewUrl = URL.createObjectURL(blob);
    showPreviewMedia(tempPreviewUrl, isVideoBlob(blob));
  } else {
    showEmptyState();
  }

  document.addEventListener('keydown', handleKeyDown);
  modal.classList.add('active');
}
