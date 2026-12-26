
/* =====================================================
   POLAVARAM VILLAGE PUBLIC GALLERY
===================================================== */

const GALLERY_API_URL = 'https://script.google.com/macros/s/AKfycbwU2ZIRSPby1J9zEZKPtIYugBKa-USzbP5n6mioYzwI5M2D719qxeut8UHsWaWFbo9Puw/exec';

let galleryItems = [];
let currentCategory = 'images';
let currentZoom = 1;
let jsonpCounter = 0;


/* =====================================================
   LOAD PUBLIC GALLERY
===================================================== */

function loadGallery() {
  const status = document.getElementById('galleryStatus');

  if (!GALLERY_API_URL) {
    status.textContent = 'Gallery connection is not configured yet.';
    status.className = 'gallery-status error';
    return;
  }

  status.textContent = 'Loading village memories...';
  status.className = 'gallery-status';

  const callbackName = 'galleryCallback' + (++jsonpCounter);
  const script = document.createElement('script');
  let completed = false;

  const timeout = setTimeout(function () {
    if (completed) return;

    completed = true;
    delete window[callbackName];
    script.remove();

    status.textContent = 'Unable to connect to the Gallery. Please try again.';
    status.className = 'gallery-status error';
  }, 20000);

  window[callbackName] = function (response) {
    console.log('GALLERY CALLBACK EXECUTED:', response);

    if (completed) return;

    completed = true;
    clearTimeout(timeout);

    delete window[callbackName];
    script.remove();

    if (!response || !response.success || !Array.isArray(response.media)) {
      status.textContent = 'Invalid Gallery response.';
      status.className = 'gallery-status error';
      return;
    }

    galleryItems = response.media;
    renderGallery();
  };

  script.onload = function () {
    console.log('GALLERY API SCRIPT LOADED SUCCESSFULLY');
  };

  script.onerror = function () {
    console.error('GALLERY API SCRIPT FAILED TO LOAD');

    if (completed) return;

    completed = true;
    clearTimeout(timeout);
    delete window[callbackName];
    script.remove();

    status.textContent = 'Could not load Gallery media.';
    status.className = 'gallery-status error';
  };

  script.src =
    GALLERY_API_URL +
    '?mode=public&callback=' +
    encodeURIComponent(callbackName) +
    '&_=' + Date.now();

  document.body.appendChild(script);

  console.log('GALLERY API SCRIPT ADDED:', script.src);
}


/* =====================================================
   CATEGORY TABS
===================================================== */

function switchCategory(category) {
  currentCategory = category;

  const imagesTab = document.getElementById('imagesTab');
  const videosTab = document.getElementById('videosTab');

  imagesTab.classList.toggle('active', category === 'images');
  videosTab.classList.toggle('active', category === 'videos');

  imagesTab.setAttribute('aria-selected', String(category === 'images'));
  videosTab.setAttribute('aria-selected', String(category === 'videos'));

  document.getElementById('sectionTitle').textContent =
    category === 'images' ? 'Village Memories' : 'Village Videos';

  document.getElementById('sectionDescription').textContent =
    category === 'images'
      ? 'Explore photographs of our village.'
      : 'Watch moments and events from Polavaram.';

  renderGallery();
}


/* =====================================================
   GET GOOGLE DRIVE VIDEO URLS
===================================================== */

function getDriveFileId(item) {
  if (item.fileId) {
    return item.fileId;
  }

  const match = String(item.url || '').match(/\/d\/([^/]+)/);

  return match ? match[1] : '';
}


function getVideoPlaybackUrl(item) {
  const fileId = getDriveFileId(item);

  if (!fileId) {
    return item.url || '';
  }

  return 'https://drive.google.com/uc?export=download&id=' +
    encodeURIComponent(fileId);
}


function getVideoOpenUrl(item) {
  const fileId = getDriveFileId(item);

  if (fileId) {
    return 'https://drive.google.com/file/d/' +
      encodeURIComponent(fileId) + '/view';
  }

  return item.url || '#';
}


/* =====================================================
   CREATE MOBILE-FRIENDLY VIDEO PLAYER
===================================================== */

function createVideoPlayer(item) {
  const videoFrame = document.createElement('div');
  videoFrame.className = 'video-frame';

  const video = document.createElement('video');

  video.className = 'gallery-video';
  video.controls = true;
  video.playsInline = true;
  video.preload = 'metadata';

  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  video.setAttribute('controls', '');
  video.setAttribute('preload', 'metadata');

  video.style.width = '100%';
  video.style.height = '100%';
  video.style.display = 'block';
  video.style.objectFit = 'contain';
  video.style.background = '#000';

  video.src = getVideoPlaybackUrl(item);

  video.onerror = function () {
    console.error(
      'Video playback failed:',
      item.fileName,
      video.error
    );

    video.style.display = 'none';

    let fallback = videoFrame.querySelector('.video-fallback');

    if (!fallback) {
      fallback = document.createElement('div');
      fallback.className = 'video-fallback';

      fallback.style.padding = '24px 12px';
      fallback.style.textAlign = 'center';
      fallback.style.background = '#101b15';
      fallback.style.color = '#fff';

      const message = document.createElement('p');
      message.textContent =
        'This video could not play directly on this device.';

      const link = document.createElement('a');
      link.href = getVideoOpenUrl(item);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Open video in Google Drive';

      link.style.display = 'inline-block';
      link.style.marginTop = '10px';
      link.style.padding = '10px 16px';
      link.style.background = '#176b4b';
      link.style.color = '#fff';
      link.style.borderRadius = '8px';
      link.style.textDecoration = 'none';

      fallback.appendChild(message);
      fallback.appendChild(link);

      videoFrame.appendChild(fallback);
    }
  };

  videoFrame.appendChild(video);

  return videoFrame;
}


/* =====================================================
   RENDER MEDIA
===================================================== */

function renderGallery() {
  const grid = document.getElementById('galleryGrid');
  const status = document.getElementById('galleryStatus');

  grid.replaceChildren();

  status.textContent = '';
  status.className = 'gallery-status';

  const filteredItems = galleryItems.filter(function (item) {
    return currentCategory === 'images'
      ? item.mediaType === 'image'
      : item.mediaType === 'video';
  });

  document.getElementById('mediaCount').textContent =
    filteredItems.length +
    (filteredItems.length === 1 ? ' item' : ' items');

  if (filteredItems.length === 0) {
    status.textContent =
      currentCategory === 'images'
        ? 'No photographs have been added yet.'
        : 'No videos have been added yet.';

    return;
  }

  filteredItems.forEach(function (item, index) {
    const card = document.createElement('article');
    card.className = 'gallery-card';

    if (item.mediaType === 'image') {
      const imageButton = document.createElement('button');

      imageButton.type = 'button';
      imageButton.className = 'gallery-image-button';

      imageButton.setAttribute(
        'aria-label',
        'View image: ' + item.fileName
      );

      const image = document.createElement('img');

      image.className = 'gallery-media';
      image.alt = item.fileName;
      image.loading = 'lazy';

      image.onerror = function () {
        image.alt = 'Image could not be loaded';
        console.error('Gallery image failed:', item.fileName);
      };

      imageButton.appendChild(image);

      imageButton.addEventListener('click', function () {
        openImageViewer(item);
      });

      card.appendChild(imageButton);

      setTimeout(function () {
        if (image.isConnected) {
          image.src = item.url;
        }
      }, index * 2000);

    } else if (item.mediaType === 'video') {
      const videoFrame = createVideoPlayer(item);
      card.appendChild(videoFrame);
    }

    const info = document.createElement('div');
    info.className = 'gallery-card-info';

    const name = document.createElement('p');
    name.textContent = item.fileName;

    info.appendChild(name);
    card.appendChild(info);

    grid.appendChild(card);
  });
}


/* =====================================================
   IMAGE VIEWER
===================================================== */

function openImageViewer(item) {
  const viewer = document.getElementById('imageViewer');
  const image = document.getElementById('viewerImage');

  image.src = item.url;
  image.alt = item.fileName;

  document.getElementById('viewerCaption').textContent =
    item.fileName;

  currentZoom = 1;
  updateZoom();

  viewer.classList.add('open');
  viewer.setAttribute('aria-hidden', 'false');

  document.body.style.overflow = 'hidden';

  document.getElementById('closeViewer').focus();
}


function closeImageViewer() {
  const viewer = document.getElementById('imageViewer');

  viewer.classList.remove('open');
  viewer.setAttribute('aria-hidden', 'true');

  document.getElementById('viewerImage').src = '';

  document.body.style.overflow = '';
}


/* =====================================================
   IMAGE ZOOM
===================================================== */

function updateZoom() {
  const image = document.getElementById('viewerImage');

  image.style.transform = 'scale(' + currentZoom + ')';

  document.getElementById('zoomLevel').textContent =
    Math.round(currentZoom * 100) + '%';
}


function zoomIn() {
  currentZoom = Math.min(3, currentZoom + 0.25);
  updateZoom();
}


function zoomOut() {
  currentZoom = Math.max(0.5, currentZoom - 0.25);
  updateZoom();
}


function resetZoom() {
  currentZoom = 1;
  updateZoom();
}


/* =====================================================
   EVENT LISTENERS
===================================================== */

document.addEventListener('DOMContentLoaded', function () {

  document.getElementById('imagesTab').addEventListener(
    'click',
    function () {
      switchCategory('images');
    }
  );

  document.getElementById('videosTab').addEventListener(
    'click',
    function () {
      switchCategory('videos');
    }
  );

  document.getElementById('closeViewer').addEventListener(
    'click',
    closeImageViewer
  );

  document.getElementById('zoomIn').addEventListener(
    'click',
    zoomIn
  );

  document.getElementById('zoomOut').addEventListener(
    'click',
    zoomOut
  );

  document.getElementById('resetZoom').addEventListener(
    'click',
    resetZoom
  );

  document.getElementById('imageViewer').addEventListener(
    'click',
    function (event) {
      if (event.target.id === 'imageViewer') {
        closeImageViewer();
      }
    }
  );

  document.addEventListener('keydown', function (event) {
    const viewer = document.getElementById('imageViewer');

    if (!viewer.classList.contains('open')) return;

    if (event.key === 'Escape') {
      closeImageViewer();
    }

    if (event.key === '+' || event.key === '=') {
      zoomIn();
    }

    if (event.key === '-') {
      zoomOut();
    }
  });

  loadGallery();
});
