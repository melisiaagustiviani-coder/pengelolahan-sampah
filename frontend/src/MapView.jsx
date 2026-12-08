import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polygon,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import { getPhotoUrl } from './api.js';

const FOCUS_CENTER = [-2.0625, 106.0635];

// Batas area fokus sekitar Balunijuk & Pagarawan
const AREA_BOUNDS = [
  [-2.0715, 106.0525],
  [-2.0515, 106.0745],
];

// Data kawasan lengkap dengan titik jalan & gang
const AREA_ZONES = [
  {
    id: 'pagarawan',
    name: 'Kawasan Pagarawan',
    subtitle: 'Desa Pagarawan · Kec. Merawang',
    zoomCenter: [-2.0576, 106.0618],
    zoomLevel: 17,
    bounds: [
      [-2.0608, 106.0575],
      [-2.0548, 106.0665],
    ],
    positions: [
      [-2.0615, 106.0550],
      [-2.0615, 106.0715],
      [-2.0545, 106.0715],
      [-2.0545, 106.0550],
    ],
    streetsAndAlleys: [
      { name: 'Jl. Raya Pagarawan', pos: [-2.0578, 106.0622] },
      { name: 'Gg. Damai Pagarawan', pos: [-2.0563, 106.0595] },
      { name: 'Gg. Melati Pagarawan', pos: [-2.0592, 106.0652] },
      { name: 'Gg. Nelayan / Simpang Pagarawan', pos: [-2.0568, 106.0644] },
      { name: 'Jl. Lingkungan Dusun I & II', pos: [-2.0586, 106.0602] },
    ],
    pathOptions: {
      color: '#d88832',
      fillColor: '#f5be6e',
      fillOpacity: 0.14,
      weight: 2,
    },
  },
  {
    id: 'balunijuk',
    name: 'Kawasan Balunijuk',
    subtitle: 'Desa Balunijuk · Sekitar Kampus UBB',
    zoomCenter: [-2.0648, 106.0628],
    zoomLevel: 17,
    bounds: [
      [-2.0676, 106.0585],
      [-2.0618, 106.0675],
    ],
    positions: [
      [-2.0678, 106.0550],
      [-2.0678, 106.0715],
      [-2.0615, 106.0715],
      [-2.0615, 106.0550],
    ],
    streetsAndAlleys: [
      { name: 'Jl. Raya Balunijuk', pos: [-2.0642, 106.0628] },
      { name: 'Jl. PNPM Balunijuk', pos: [-2.0636, 106.0662] },
      { name: 'Gang Family', pos: [-2.0661, 106.0604] },
      { name: 'Gang Kopi', pos: [-2.0658, 106.0644] },
      { name: 'Jl. Akses Pemukiman & Gang', pos: [-2.0650, 106.0616] },
    ],
    pathOptions: {
      color: '#2e7d6b',
      fillColor: '#6ec4b0',
      fillOpacity: 0.14,
      weight: 2,
    },
  },
];

// 6 Kontainer terdaftar: Pagarawan (1, 2, 3) & Balunijuk (Balunijuk 1, Balunijuk 2, Balunijuk 3)
export const INITIAL_REGISTERED_BINS = [
  {
    bin_id: 'PGR-01',
    zone_id: 'pagarawan',
    area_label: 'Pagarawan',
    bin_code: 'Kontainer 1',
    street_name: 'Jl. Raya Pagarawan',
    capacity: 660,
    status: 'AVAILABLE',
    lat: -2.0575,
    lng: 106.0618,
  },
  {
    bin_id: 'PGR-02',
    zone_id: 'pagarawan',
    area_label: 'Pagarawan',
    bin_code: 'Kontainer 2',
    street_name: 'Gg. Damai Pagarawan',
    capacity: 240,
    status: 'FULL',
    lat: -2.0562,
    lng: 106.0592,
  },
  {
    bin_id: 'PGR-03',
    zone_id: 'pagarawan',
    area_label: 'Pagarawan',
    bin_code: 'Kontainer 3',
    street_name: 'Gg. Melati Pagarawan',
    capacity: 240,
    status: 'AVAILABLE',
    lat: -2.0594,
    lng: 106.0658,
  },
  {
    bin_id: 'BLJ-01',
    zone_id: 'balunijuk',
    area_label: 'Balunijuk',
    bin_code: 'Kontainer Balunijuk 1',
    street_name: 'Jl. Raya Balunijuk',
    capacity: 660,
    status: 'AVAILABLE',
    lat: -2.0642,
    lng: 106.0625,
  },
  {
    bin_id: 'BLJ-02',
    zone_id: 'balunijuk',
    area_label: 'Balunijuk',
    bin_code: 'Kontainer Balunijuk 2',
    street_name: 'Gang Family · Balunijuk',
    capacity: 240,
    status: 'FULL',
    lat: -2.0660,
    lng: 106.0602,
  },
  {
    bin_id: 'BLJ-03',
    zone_id: 'balunijuk',
    area_label: 'Balunijuk',
    bin_code: 'Kontainer Balunijuk 3',
    street_name: 'Gang Kopi · Balunijuk',
    capacity: 240,
    status: 'AVAILABLE',
    lat: -2.0656,
    lng: 106.0648,
  },
];

const alleyDotIcon = L.divIcon({
  className: 'alley-label-dot',
  html: '<span style="display:inline-block;width:7px;height:7px;border-radius:9999px;background:#1e293b;border:1.5px solid #ffffff;box-shadow:0 1px 2px rgba(0,0,0,0.4);"></span>',
  iconSize: [8, 8],
  iconAnchor: [4, 4],
});

function inferZoneId(lat) {
  return Number(lat) > -2.0615 ? 'pagarawan' : 'balunijuk';
}

function inferAreaLabel(zoneId) {
  return zoneId === 'balunijuk' ? 'Balunijuk' : 'Pagarawan';
}

function MapViewportController({ activeZone, focusedBin }) {
  const map = useMap();

  useEffect(() => {
    if (focusedBin) {
      map.flyTo([Number(focusedBin.lat), Number(focusedBin.lng)], 17, { duration: 0.65 });
      return;
    }
    if (activeZone) {
      map.flyTo(activeZone.zoomCenter, activeZone.zoomLevel || 17, { duration: 0.65 });
      return;
    }
    map.flyTo(FOCUS_CENTER, 16, { duration: 0.6 });
  }, [activeZone, focusedBin, map]);

  return null;
}

// Form pengaduan khusus Warga
// Form pengaduan khusus Warga
function CitizenComplaintForm({
  targetType,
  targetId,
  targetTitle,
  areaLabel,
  streetName,
  lat,
  lng,
  onSubmitComplaint,
}) {
  const galleryInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [reporterName, setReporterName] = useState('');
  const [note, setNote] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [sentMessage, setSentMessage] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');

  function stopCameraStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }

  useEffect(() => {
    return () => {
      if (photoPreview) {
        URL.revokeObjectURL(photoPreview);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, [photoPreview]);

  useEffect(() => {
    if (cameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraOpen]);

  function applySelectedFile(file) {
    if (!file) return;
    if (photoPreview) {
      URL.revokeObjectURL(photoPreview);
    }
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    if (sentMessage) setSentMessage('');
    setCameraError('');
  }

  function handlePhotoSelected(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    applySelectedFile(file);
  }

  async function handleOpenCamera() {
    setCameraError('');
    if (sentMessage) setSentMessage('');

    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isMobile) {
      cameraInputRef.current?.click();
      return;
    }

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        streamRef.current = stream;
        setCameraOpen(true);
        return;
      } catch {
        setCameraError('Kamera tidak dapat diakses langsung, membuka pilihan kamera...');
      }
    }

    cameraInputRef.current?.click();
  }

  function handleCapturePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `kamera-${Date.now()}.jpg`, { type: 'image/jpeg' });
        applySelectedFile(file);
        stopCameraStream();
      },
      'image/jpeg',
      0.9
    );
  }

  function clearPhoto() {
    if (photoPreview) {
      URL.revokeObjectURL(photoPreview);
    }
    setPhotoFile(null);
    setPhotoPreview('');
    if (galleryInputRef.current) galleryInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = note.trim();
    if (!trimmed && !photoFile) return;

    const payload = {
      id: `cmp-${Date.now()}`,
      targetType,
      bin_id: targetId,
      targetId,
      targetTitle,
      areaLabel,
      streetName,
      reporterName: reporterName.trim() || 'Warga Setempat',
      lat: Number(lat),
      lng: Number(lng),
      description: trimmed || 'Pengaduan kondisi kontainer dengan lampiran foto.',
      photoFile,
      photoPreview,
      createdAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };

    if (onSubmitComplaint) {
      await onSubmitComplaint(payload);
    }

    stopCameraStream();
    setNote('');
    clearPhoto();
    setSentMessage('Pengaduan terkirim.');
  }

  return (
    <form onSubmit={handleSubmit} className="mt-2.5 space-y-1.5 border-t border-stone-200 pt-2">
      <label className="block text-xs font-semibold text-stone-800">
        Buat Pengaduan
      </label>

      <div>
        <label className="block text-[11px] font-medium text-stone-700">
          Nama Pelapor
        </label>
        <input
          type="text"
          value={reporterName}
          onChange={(e) => {
            setReporterName(e.target.value);
            if (sentMessage) setSentMessage('');
          }}
          placeholder="Masukkan nama kamu..."
          className="mt-0.5 w-full rounded border border-stone-300 bg-white px-2 py-1 text-xs text-stone-800 focus:border-emerald-700 focus:outline-none"
        />
      </div>

      <textarea
        rows={2}
        value={note}
        onChange={(e) => {
          setNote(e.target.value);
          if (sentMessage) setSentMessage('');
        }}
        placeholder="Tuliskan pengaduan kondisi kontainer..."
        className="w-full rounded border border-stone-300 bg-white px-2 py-1 text-xs text-stone-800 focus:border-emerald-700 focus:outline-none"
      />

      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoSelected}
        className="hidden"
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePhotoSelected}
        className="hidden"
      />

      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() => {
            stopCameraStream();
            galleryInputRef.current?.click();
          }}
          className="flex-1 rounded border border-stone-300 bg-stone-50 px-2 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-100"
        >
          Pilih Foto
        </button>
        <button
          type="button"
          onClick={handleOpenCamera}
          className="flex-1 rounded border border-emerald-700/40 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-900 hover:bg-emerald-100"
        >
          Foto Kamera
        </button>
      </div>

      {cameraError && (
        <p className="text-[11px] text-amber-700">{cameraError}</p>
      )}

      {cameraOpen && (
        <div className="space-y-1.5 rounded border border-stone-300 bg-stone-900 p-1.5">
          <video
            ref={videoRef}
            playsInline
            muted
            className="h-32 w-full rounded object-cover"
          />
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={handleCapturePhoto}
              className="flex-1 rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
            >
              Jepret Foto
            </button>
            <button
              type="button"
              onClick={stopCameraStream}
              className="rounded bg-stone-700 px-2 py-1 text-[11px] font-semibold text-stone-200 hover:bg-stone-600"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {photoPreview && (
        <div>
          <img
            src={photoPreview}
            alt="Preview foto pengaduan"
            className="h-24 w-full rounded border border-stone-200 object-cover"
          />
          <div className="mt-1 flex items-center justify-between text-[11px] text-stone-500">
            <span className="truncate">{photoFile?.name || 'Foto terlampir'}</span>
            <button
              type="button"
              onClick={clearPhoto}
              className="ml-2 font-semibold text-rose-600 hover:underline"
            >
              Hapus foto
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-0.5">
        <button
          type="submit"
          className="rounded bg-emerald-800 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-900"
        >
          Kirim Pengaduan
        </button>
        {sentMessage && (
          <span className="text-[11px] font-semibold text-emerald-700">{sentMessage}</span>
        )}
      </div>
    </form>
  );
}

// Daftar laporan yang masuk pada kontainer tertentu (untuk Admin)
function AdminBinReportsView({ complaints = [] }) {
  return (
    <div className="mt-2.5 border-t border-stone-200 pt-2 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-stone-800">Pengaduan Masuk</span>
        <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
          {complaints.length}
        </span>
      </div>

      {complaints.length > 0 ? (
        <div className="mt-1.5 max-h-36 space-y-1.5 overflow-y-auto pr-0.5">
          {complaints.map((item) => (
            <div key={item.id} className="rounded border border-rose-200 bg-rose-50/60 p-1.5 text-[11px]">
              <div className="flex items-center justify-between font-semibold text-rose-950">
                <span>Pelapor: {item.reporterName}</span>
                {item.createdAt && <span className="text-[10px] text-stone-400">{item.createdAt}</span>}
              </div>
              <p className="mt-0.5 text-stone-700">{item.description}</p>
              {item.photoPreview && (
                <img
                  src={item.photoPreview}
                  alt="Bukti foto laporan warga"
                  className="mt-1 h-20 w-full rounded object-cover"
                />
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-1.5 text-[11px] text-stone-500">
          Belum ada pengaduan pada kontainer ini.
        </p>
      )}
    </div>
  );
}

function makeIcon(kind, status) {
  const color = kind === 'bin'
    ? ({ AVAILABLE: '#33875a', FULL: '#d88832', MAINTENANCE: '#7c8390' }[status] || '#33875a')
    : ({ REPORTED: '#dc624d', IN_PROGRESS: '#d88832', CLEANED: '#33875a' }[status] || '#dc624d');
  const glyph = kind === 'bin' ? '▰' : '!';

  return L.divIcon({
    className: 'map-pin',
    html: `<span style="position:relative;display:inline-flex;align-items:center;justify-content:center;--pin-color:${color}">${glyph}</span>`,
    iconSize: [34, 40],
    iconAnchor: [17, 36],
    popupAnchor: [0, -32],
  });
}

function MapClickHandler({ onMapClick }) {
  useMapEvents({
    click(event) {
      if (onMapClick) onMapClick({ lat: event.latlng.lat, lng: event.latlng.lng });
    },
  });
  return null;
}

function coordinatesFromBoundary(boundary) {
  const ring = boundary?.coordinates?.[0] || [];
  return ring.map(([lng, lat]) => [lat, lng]);
}

export default function MapView({
  overview,
  bins: externalBins,
  complaintsByBin: externalComplaintsByBin,
  focusedBinId,
  onSelectBin,
  onMapClick,
  onSubmitComplaint,
  selectedPoint,
  polygonPoints = [],
  isCitizenView = true,
  className = '',
}) {
  const [activeZoneId, setActiveZoneId] = useState(null);
  const [focusedBin, setFocusedBin] = useState(null);
  const [isZonePanelOpen, setIsZonePanelOpen] = useState(false);
  const [localComplaintsByBin, setLocalComplaintsByBin] = useState({});

  const complaintsByBin = externalComplaintsByBin || localComplaintsByBin;
  const isAdminView = !isCitizenView;

  const draftPolygon = useMemo(() => polygonPoints.map(({ lat, lng }) => [lat, lng]), [polygonPoints]);

  const allBins = useMemo(() => {
    const source = externalBins?.length
      ? externalBins
      : overview?.bins?.length
        ? overview.bins
        : INITIAL_REGISTERED_BINS;

    return source.map((bin) => {
      const zoneId = bin.zone_id || inferZoneId(bin.lat);
      return {
        ...bin,
        zone_id: zoneId,
        area_label: bin.area_label || inferAreaLabel(zoneId),
      };
    });
  }, [externalBins, overview?.bins]);

  useEffect(() => {
    if (!focusedBinId) return;
    const found = allBins.find((item) => String(item.bin_id) === String(focusedBinId));
    if (found) {
      setActiveZoneId(found.zone_id || inferZoneId(found.lat));
      setFocusedBin(found);
    }
  }, [focusedBinId, allBins]);

  const activeZone = useMemo(
    () => AREA_ZONES.find((zone) => zone.id === activeZoneId) || null,
    [activeZoneId]
  );

  const visibleBins = useMemo(() => {
    if (!activeZoneId) return allBins;
    return allBins.filter((bin) => bin.zone_id === activeZoneId);
  }, [activeZoneId, allBins]);

  function handleSelectZone(zoneId) {
    setFocusedBin(null);
    setActiveZoneId((prev) => (prev === zoneId ? null : zoneId));
  }

  function handleSelectBin(bin) {
    setActiveZoneId(bin.zone_id || inferZoneId(bin.lat));
    setFocusedBin(bin);
    if (onSelectBin) {
      onSelectBin(bin);
    }
  }

  async function handleComplaintSubmitted(payload) {
    const binKey = String(payload.bin_id || payload.targetId);
    const matchingBin = allBins.find((b) => String(b.bin_id) === binKey);
    const enrichedPayload = {
      ...payload,
      areaLabel:
        payload.areaLabel ||
        matchingBin?.area_label ||
        inferAreaLabel(matchingBin?.zone_id || inferZoneId(payload.lat)),
      targetTitle: payload.targetTitle || matchingBin?.bin_code || binKey,
    };

    if (!externalComplaintsByBin) {
      setLocalComplaintsByBin((prev) => ({
        ...prev,
        [binKey]: [enrichedPayload, ...(prev[binKey] || [])],
      }));
    }
    const currentList = Array.isArray(window.__BALUN_IJUK_COMPLAINTS__)
      ? window.__BALUN_IJUK_COMPLAINTS__
      : [];
    const nextList = [enrichedPayload, ...currentList];
    window.__BALUN_IJUK_COMPLAINTS__ = nextList;
    try {
      localStorage.setItem(
        'balunijuk_bin_complaints',
        JSON.stringify(nextList.map(({ photoFile, ...rest }) => rest))
      );
    } catch {
      // abaikan jika storage penuh
    }
    window.dispatchEvent(
      new CustomEvent('balunijuk:complaint-added', {
        detail: { complaint: enrichedPayload, allComplaints: nextList },
      })
    );

    if (onSubmitComplaint) {
      await onSubmitComplaint(enrichedPayload);
    }
  }

  return (
    <div className="relative h-full w-full">
      {isAdminView && (
        isZonePanelOpen ? (
          <div className="absolute left-3 top-3 z-[1000] max-h-[82vh] w-64 overflow-y-auto rounded-xl border border-stone-200 bg-white/95 p-2.5 shadow-md backdrop-blur">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-stone-700">
                Pilih Kawasan Peta
              </span>
              <div className="flex items-center gap-2">
                {activeZone && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveZoneId(null);
                      setFocusedBin(null);
                    }}
                    className="text-[11px] font-semibold text-emerald-700 hover:underline"
                  >
                    Semua
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsZonePanelOpen(false)}
                  aria-label="Tutup pilihan kawasan"
                  title="Tutup"
                  className="flex h-5 w-5 items-center justify-center rounded-md text-xs font-bold text-stone-500 hover:bg-stone-100 hover:text-stone-800"
                >
                  ×
                </button>
              </div>
            </div>

            <div className="mt-2 flex gap-1.5">
              {AREA_ZONES.map((zone) => {
                const isSelected = activeZoneId === zone.id;
                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => handleSelectZone(zone.id)}
                    className={`flex-1 rounded-lg border px-2 py-1 text-xs font-semibold transition ${
                      isSelected
                        ? 'border-emerald-700 bg-emerald-800 text-white'
                        : 'border-stone-300 bg-stone-50 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    {zone.name.replace('Kawasan ', '')}
                  </button>
                );
              })}
            </div>

            {activeZone && (
              <div className="mt-2.5 border-t border-stone-200 pt-2 text-xs">
                <strong className="block text-stone-900">{activeZone.name}</strong>
                <span className="font-semibold text-stone-700">Jalan & Gang:</span>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-stone-600">
                  {activeZone.streetsAndAlleys.map((street) => (
                    <li key={street.name}>{street.name}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsZonePanelOpen(true)}
            className="absolute left-3 top-3 z-[1000] rounded-lg border border-stone-200 bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-stone-800 shadow-md backdrop-blur hover:bg-stone-50"
          >
            Kawasan Peta
          </button>
        )
      )}

      <MapContainer
        center={FOCUS_CENTER}
        zoom={16}
        minZoom={15}
        maxZoom={18}
        maxBounds={AREA_BOUNDS}
        maxBoundsViscosity={1.0}
        scrollWheelZoom
        className={`map-canvas ${className}`}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapViewportController activeZone={activeZone} focusedBin={focusedBin} />
        <MapClickHandler onMapClick={onMapClick} />

        {AREA_ZONES.map((zone) => {
          const isSelected = activeZoneId === zone.id;
          return (
            <Polygon
              key={zone.id}
              positions={zone.positions}
              pathOptions={{
                ...zone.pathOptions,
                weight: isSelected ? 3 : 1.5,
                fillOpacity: isSelected ? 0.22 : 0.14,
              }}
              eventHandlers={{
                click: () => handleSelectZone(zone.id),
              }}
            >
              <Tooltip sticky>{zone.name}</Tooltip>
            </Polygon>
          );
        })}

        {isAdminView &&
          activeZone?.streetsAndAlleys.map((street) => (
            <Marker
              key={`${activeZone.id}-${street.name}`}
              position={street.pos}
              icon={alleyDotIcon}
              interactive={false}
            >
              <Tooltip permanent direction="top" offset={[0, -4]}>
                {street.name}
              </Tooltip>
            </Marker>
          ))}

        {visibleBins.map((bin) => {
          const binComplaints = complaintsByBin[String(bin.bin_id)] || [];
          return (
            <Marker
              key={`bin-${bin.bin_id}`}
              position={[Number(bin.lat), Number(bin.lng)]}
              icon={makeIcon('bin', bin.status)}
              eventHandlers={{
                click: () => handleSelectBin(bin),
              }}
            >
              <Tooltip direction="top" offset={[0, -28]}>
                {bin.area_label} · {bin.bin_code}
              </Tooltip>
              <Popup>
                <div className="max-h-64 min-w-52 overflow-y-auto pr-1">
                  <strong className="block text-sm text-stone-900">
                    {bin.area_label} · {bin.bin_code}
                  </strong>
                  {bin.street_name && (
                    <span className="block text-xs text-stone-500">{bin.street_name}</span>
                  )}
                  <span className="mt-0.5 inline-block text-xs font-medium text-emerald-800">
                    Kapasitas {bin.capacity} L · {bin.status.replace('_', ' ')}
                  </span>

                  {isAdminView ? (
                    <AdminBinReportsView complaints={binComplaints} />
                  ) : (
                    <CitizenComplaintForm
                      targetType="bin"
                      targetId={bin.bin_id}
                      targetTitle={bin.bin_code}
                      areaLabel={bin.area_label}
                      streetName={bin.street_name}
                      lat={bin.lat}
                      lng={bin.lng}
                      onSubmitComplaint={handleComplaintSubmitted}
                    />
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}

        {(overview?.dumps || []).map((dump) => {
          const dumpComplaints = complaintsByBin[String(dump.dump_id)] || [];
          return (
            <Marker
              key={`dump-${dump.dump_id}`}
              position={[Number(dump.lat), Number(dump.lng)]}
              icon={makeIcon('dump', dump.status)}
            >
              <Popup>
                <div className="max-h-64 w-52 overflow-y-auto pr-1">
                  {dump.photo_url && (
                    <img
                      className="mb-2 h-24 w-full rounded-lg object-cover"
                      src={getPhotoUrl(dump.photo_url)}
                      alt="Foto lokasi sampah"
                    />
                  )}
                  <strong className="block">Laporan #{dump.dump_id}</strong>
                  <span className="text-xs font-semibold text-rose-700">{dump.status.replace('_', ' ')}</span>
                  <p className="mt-1 text-sm">{dump.description}</p>
                  <span className="text-xs text-stone-500">Pelapor: {dump.reporter_name}</span>

                  {isAdminView ? (
                    <AdminBinReportsView complaints={dumpComplaints} />
                  ) : (
                    <CitizenComplaintForm
                      targetType="dump"
                      targetId={dump.dump_id}
                      targetTitle={`Laporan #${dump.dump_id}`}
                      lat={dump.lat}
                      lng={dump.lng}
                      onSubmitComplaint={handleComplaintSubmitted}
                    />
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}

        {(overview?.routes || []).map((route) => {
          const positions = coordinatesFromBoundary(route.boundary);
          return positions.length ? (
            <Polygon
              key={`route-${route.route_id}`}
              positions={positions}
              pathOptions={{ color: '#417953', fillColor: '#80b38d', fillOpacity: 0.16, weight: 2 }}
            >
              <Popup>
                <strong>{route.route_name}</strong>
                <br />
                {route.schedule}
                {route.officer_name && (
                  <>
                    <br />
                    Petugas: {route.officer_name}
                  </>
                )}
              </Popup>
            </Polygon>
          ) : null;
        })}

        {draftPolygon.length >= 2 && (
          <Polygon
            positions={draftPolygon}
            pathOptions={{ color: '#d88832', dashArray: '5 7', fillOpacity: 0.1 }}
          />
        )}

        {selectedPoint && (
          <CircleMarker
            center={[selectedPoint.lat, selectedPoint.lng]}
            radius={8}
            pathOptions={{ color: '#fff', weight: 3, fillColor: '#27563b', fillOpacity: 1 }}
          >
            <Popup>
              Lokasi dipilih · {selectedPoint.lat.toFixed(5)}, {selectedPoint.lng.toFixed(5)}
            </Popup>
          </CircleMarker>
        )}
      </MapContainer>
    </div>
  );
}