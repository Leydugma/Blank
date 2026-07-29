"use client";

import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Check, Loader2, MapPin, X } from "lucide-react";
import type { Project } from "@/lib/types";
import { PIN_COLOR_PRESETS, PIN_SHAPES } from "@/lib/types";
import StatusChip from "./StatusChip";
import { formatDate, isOverdue } from "@/lib/dates";
import { geocodeProjectAction, updateProjectCoords, updateProjectPinStyle } from "@/app/actions";

const STATUS_COLOR: Record<string, string> = {
  Planning: "#B98B1E",
  "In Progress": "#5B7553",
  "On Hold": "#B15A2A",
  Complete: "#2F4858",
};

function pinIconHtml(color: string, shape: string): string {
  const shadow = "box-shadow:0 1px 4px rgba(0,0,0,0.45);";
  if (shape === "square") {
    return `<div style="width:16px;height:16px;background:${color};border:2px solid #fff;border-radius:3px;${shadow}"></div>`;
  }
  if (shape === "ring") {
    return `<div style="width:16px;height:16px;background:#fff;border:3px solid ${color};border-radius:50%;${shadow}"></div>`;
  }
  if (shape === "diamond") {
    return `<div style="width:16px;height:16px;display:flex;align-items:center;justify-content:center;"><div style="width:11px;height:11px;background:${color};border:2px solid #fff;transform:rotate(45deg);${shadow}"></div></div>`;
  }
  return `<div style="width:16px;height:16px;background:${color};border:2px solid #fff;border-radius:50%;${shadow}"></div>`;
}

export default function MapClient({ initialProjects }: { initialProjects: Project[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const focusId = searchParams.get("focus") ? Number(searchParams.get("focus")) : null;

  const [projects, setProjects] = useState(initialProjects);
  const [ready, setReady] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [failedIds, setFailedIds] = useState<number[]>([]);
  const [retryTick, setRetryTick] = useState(0);
  const [manualTarget, setManualTarget] = useState("");
  const [previewId, setPreviewId] = useState<number | null>(null);
  const [editingPinId, setEditingPinId] = useState<number | null>(null);
  const [placedNote, setPlacedNote] = useState("");

  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<import("leaflet").Map | null>(null);
  const markersLayerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const markerRefs = useRef<Record<number, import("leaflet").Marker>>({});
  const clickTimers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});
  const manualTargetRef = useRef("");
  const projectsRef = useRef(projects);

  useEffect(() => {
    manualTargetRef.current = manualTarget;
  }, [manualTarget]);
  useEffect(() => {
    projectsRef.current = projects;
  }, [projects]);

  const withAddress = projects.filter((p) => p.address);
  const needGeocode = withAddress.filter(
    (p) => (p.lat == null || p.lng == null) && !failedIds.includes(p.id)
  );
  const plotted = withAddress.filter((p) => p.lat != null && p.lng != null);
  const noAddress = projects.filter((p) => !p.address);
  const failed = withAddress.filter(
    (p) => failedIds.includes(p.id) && (p.lat == null || p.lng == null)
  );

  // load leaflet once (client-only)
  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((mod) => {
      if (!cancelled) {
        leafletRef.current = mod.default ?? mod;
        setReady(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // geocode any projects missing coordinates, one at a time (nominatim rate limit)
  useEffect(() => {
    if (!ready || needGeocode.length === 0) return;
    let cancelled = false;
    (async () => {
      setGeocoding(true);
      for (const p of needGeocode) {
        if (cancelled) break;
        const current = projectsRef.current.find((x) => x.id === p.id);
        const alreadyPlaced = current && current.lat != null && current.lng != null;
        if (!alreadyPlaced) {
          const coords = await geocodeProjectAction(p.id, p.address!);
          if (cancelled) break;
          if (coords) {
            setProjects((prev) =>
              prev.map((x) => (x.id === p.id ? { ...x, lat: coords.lat, lng: coords.lng } : x))
            );
          } else {
            setFailedIds((prev) => (prev.includes(p.id) ? prev : [...prev, p.id]));
          }
        }
        await new Promise((r) => setTimeout(r, 1100));
      }
      if (!cancelled) setGeocoding(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, needGeocode.length, retryTick]);

  const retryOne = (id: number) => {
    setFailedIds((prev) => prev.filter((x) => x !== id));
    setRetryTick((t) => t + 1);
  };

  const onOpenProject = useCallback(
    (id: number) => {
      router.push(`/projects/${id}`);
    },
    [router]
  );

  // init / update map
  useEffect(() => {
    if (!ready || !mapRef.current || !leafletRef.current) return;
    const L = leafletRef.current;
    if (!mapInstanceRef.current) {
      mapInstanceRef.current = L.map(mapRef.current, { scrollWheelZoom: true });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(mapInstanceRef.current);
      markersLayerRef.current = L.layerGroup().addTo(mapInstanceRef.current);
      mapInstanceRef.current.on("click", async (e: import("leaflet").LeafletMouseEvent) => {
        const targetId = manualTargetRef.current;
        if (!targetId) return;
        const proj = projectsRef.current.find((x) => String(x.id) === targetId);
        try {
          await updateProjectCoords(Number(targetId), e.latlng.lat, e.latlng.lng);
          setProjects((prev) =>
            prev.map((x) =>
              String(x.id) === targetId ? { ...x, lat: e.latlng.lat, lng: e.latlng.lng } : x
            )
          );
          setPlacedNote(`Pin saved for ${proj ? proj.name : "project"}`);
          setTimeout(() => setPlacedNote(""), 2500);
        } catch {
          setPlacedNote("Couldn't save that pin — try again.");
          setTimeout(() => setPlacedNote(""), 3000);
        }
        setManualTarget("");
      });
      setTimeout(() => mapInstanceRef.current?.invalidateSize(), 50);
      setTimeout(() => mapInstanceRef.current?.invalidateSize(), 300);
    }

    markersLayerRef.current?.clearLayers();
    markerRefs.current = {};

    if (plotted.length === 0) {
      mapInstanceRef.current.setView([39.8283, -98.5795], 4);
      return;
    }

    const bounds: [number, number][] = [];
    plotted.forEach((p) => {
      const color = p.pin_color || STATUS_COLOR[p.status] || "#5B6472";
      const shape = p.pin_shape || "dot";
      const icon = L.divIcon({
        className: "",
        html: pinIconHtml(color, shape),
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      const marker = L.marker([p.lat as number, p.lng as number], { icon, draggable: true }).addTo(
        markersLayerRef.current!
      );
      marker.bindTooltip(
        `${p.name}${p.next_follow_up ? ` · follow up ${formatDate(p.next_follow_up)}` : ""}`,
        { direction: "top" }
      );
      marker.on("click", (e: import("leaflet").LeafletEvent) => {
        L.DomEvent.stopPropagation(e as unknown as Event);
        clearTimeout(clickTimers.current[p.id]);
        clickTimers.current[p.id] = setTimeout(() => setPreviewId(p.id), 230);
      });
      marker.on("dblclick", (e: import("leaflet").LeafletEvent) => {
        L.DomEvent.stopPropagation(e as unknown as Event);
        clearTimeout(clickTimers.current[p.id]);
        setPreviewId(null);
        onOpenProject(p.id);
      });
      marker.on("contextmenu", (e: import("leaflet").LeafletMouseEvent) => {
        L.DomEvent.stopPropagation(e);
        e.originalEvent?.preventDefault();
        setEditingPinId(p.id);
      });
      marker.on("dragend", (e: import("leaflet").LeafletEvent) => {
        const pos = (e.target as import("leaflet").Marker).getLatLng();
        updateProjectCoords(p.id, pos.lat, pos.lng);
        setProjects((prev) =>
          prev.map((x) => (x.id === p.id ? { ...x, lat: pos.lat, lng: pos.lng } : x))
        );
      });
      markerRefs.current[p.id] = marker;
      bounds.push([p.lat as number, p.lng as number]);
    });

    const focusProj = focusId ? plotted.find((p) => p.id === focusId) : null;
    if (focusProj) {
      mapInstanceRef.current.setView([focusProj.lat as number, focusProj.lng as number], 16);
      const m = markerRefs.current[focusProj.id];
      if (m) setTimeout(() => m.openTooltip(), 250);
    } else if (bounds.length === 1) {
      mapInstanceRef.current.setView(bounds[0], 13);
    } else {
      mapInstanceRef.current.fitBounds(bounds, { padding: [30, 30] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, plotted.length, focusId, projects]);

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="fx page-title">Map</div>
          <div className="page-sub">
            Click a pin for a quick preview · double-click to open the project · right-click to
            edit its color &amp; style
          </div>
        </div>
      </div>

      {focusId && !plotted.some((p) => p.id === focusId) && (
        <div className="muted" style={{ fontSize: 12.5, marginBottom: 12 }}>
          {failedIds.includes(focusId)
            ? "That project couldn't be located automatically — see below to place its pin by hand."
            : "Locating that project's address…"}
        </div>
      )}

      <div className="map-toolbar">
        <span style={{ fontSize: 12.5, fontWeight: 600, color: "var(--ink-soft)" }}>
          Place or move a pin by hand:
        </span>
        <select
          value={manualTarget}
          onChange={(e) => setManualTarget(e.target.value)}
          style={{
            fontSize: 12.5,
            padding: "6px 9px",
            border: "1px solid var(--line)",
            borderRadius: 6,
            background: "var(--surface-2)",
          }}
        >
          <option value="">Choose a project…</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        {manualTarget ? (
          <span style={{ fontSize: 12, color: "var(--structural)", fontWeight: 600 }}>
            Click anywhere on the map to drop the pin
          </span>
        ) : (
          <span className="muted" style={{ fontSize: 11.5 }}>
            or just drag any existing pin to reposition it
          </span>
        )}
      </div>

      {placedNote && (
        <div
          className="banner banner-sage"
          style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 600, color: "var(--sage)" }}
        >
          <Check size={14} /> {placedNote}
        </div>
      )}

      <div className="map-frame" style={{ borderColor: manualTarget ? "var(--structural)" : undefined }}>
        <div ref={mapRef} className="map-canvas" style={{ cursor: manualTarget ? "crosshair" : "" }} />
      </div>

      {previewId &&
        (() => {
          const p = projects.find((x) => x.id === previewId);
          if (!p) return null;
          return (
            <div className="map-preview">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span className="fx" style={{ fontSize: 15.5, fontWeight: 600 }}>
                      {p.name}
                    </span>
                    <StatusChip status={p.status} />
                  </div>
                  {p.address && (
                    <div className="muted" style={{ fontSize: 12.5, marginTop: 4, display: "flex", alignItems: "center", gap: 5 }}>
                      <MapPin size={12} /> {p.address}
                    </div>
                  )}
                </div>
                <button className="btn-icon" onClick={() => setPreviewId(null)}>
                  <X size={16} />
                </button>
              </div>
              <div style={{ display: "flex", gap: 16, marginTop: 10, flexWrap: "wrap", fontSize: 12.5 }}>
                {p.vendor && (
                  <span className="muted">
                    <b style={{ color: "var(--ink)" }}>With:</b> {p.vendor}
                  </span>
                )}
                {p.next_step && (
                  <span className="muted">
                    <b style={{ color: "var(--ink)" }}>Next:</b> {p.next_step}
                    {p.timeline ? ` (${p.timeline})` : ""}
                  </span>
                )}
                {p.next_follow_up && (
                  <span style={{ color: isOverdue(p.next_follow_up) ? "var(--rust)" : "var(--ink-soft)" }}>
                    <b style={{ color: isOverdue(p.next_follow_up) ? "var(--rust)" : "var(--ink)" }}>
                      Follow up:
                    </b>{" "}
                    {formatDate(p.next_follow_up)}
                    {isOverdue(p.next_follow_up) ? " · overdue" : ""}
                  </span>
                )}
              </div>
              <button
                className="btn btn-small"
                style={{ marginTop: 12 }}
                onClick={() => {
                  setPreviewId(null);
                  onOpenProject(p.id);
                }}
              >
                Open full project
              </button>
            </div>
          );
        })()}

      {geocoding && (
        <div className="muted" style={{ fontSize: 12.5, display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
          <Loader2 size={13} className="spin" /> Locating addresses on the map…
        </div>
      )}

      {failed.length > 0 && (
        <div className="banner banner-rust">
          <div style={{ color: "var(--rust)", fontWeight: 600, fontSize: 13, marginBottom: 6 }}>
            Couldn&rsquo;t place these on the map — the address may need to be more specific
            (street, city, state, ZIP):
          </div>
          {failed.map((p) => (
            <div key={p.id} className="map-failed-row">
              <span>
                {p.name} — <span className="muted">{p.address}</span>
              </span>
              <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                <button
                  className="btn-ghost btn btn-small"
                  style={{ color: "var(--rust)", borderColor: "color-mix(in srgb, var(--rust) 35%, transparent)" }}
                  onClick={() => retryOne(p.id)}
                >
                  Retry
                </button>
                <button
                  className="btn-ghost btn btn-small"
                  style={{ color: "var(--structural)", borderColor: "color-mix(in srgb, var(--structural) 35%, transparent)" }}
                  onClick={() => setManualTarget(String(p.id))}
                >
                  Place manually
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {noAddress.length > 0 && (
        <div className="muted" style={{ fontSize: 12.5 }}>
          No address on file, so not shown on the map: {noAddress.map((p) => p.name).join(", ")}
        </div>
      )}

      {editingPinId &&
        (() => {
          const p = projects.find((x) => x.id === editingPinId);
          if (!p) return null;
          return (
            <PinStyleEditor
              project={p}
              onClose={() => setEditingPinId(null)}
              onSave={async (color, shape) => {
                await updateProjectPinStyle(p.id, color, shape);
                setProjects((prev) =>
                  prev.map((x) => (x.id === p.id ? { ...x, pin_color: color, pin_shape: shape as Project["pin_shape"] } : x))
                );
                setEditingPinId(null);
              }}
              onReset={async () => {
                await updateProjectPinStyle(p.id, null, null);
                setProjects((prev) =>
                  prev.map((x) => (x.id === p.id ? { ...x, pin_color: null, pin_shape: null } : x))
                );
                setEditingPinId(null);
              }}
            />
          );
        })()}
    </div>
  );
}

function PinStyleEditor({
  project,
  onClose,
  onSave,
  onReset,
}: {
  project: Project;
  onClose: () => void;
  onSave: (color: string, shape: string) => void;
  onReset: () => void;
}) {
  const defaultColor = STATUS_COLOR[project.status] || "#5B6472";
  const [color, setColor] = useState(project.pin_color || defaultColor);
  const [shape, setShape] = useState(project.pin_shape || "dot");

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div className="dialog-box" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div className="fx" style={{ fontSize: 16, fontWeight: 600 }}>
            Pin style — {project.name}
          </div>
          <button className="btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 18 }}>
          <div
            dangerouslySetInnerHTML={{ __html: pinIconHtml(color, shape) }}
            style={{ transform: "scale(2.2)" }}
          />
        </div>

        <div className="field-label" style={{ marginBottom: 8 }}>
          Color
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          {PIN_COLOR_PRESETS.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className={`pin-swatch ${color === c ? "selected" : ""}`}
              style={{ background: c }}
            />
          ))}
          <label className="pin-swatch" style={{ overflow: "hidden", position: "relative", border: "2px solid var(--line)" }}>
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              style={{ position: "absolute", inset: -4, border: "none", padding: 0, cursor: "pointer" }}
            />
          </label>
        </div>

        <div className="field-label" style={{ marginBottom: 8 }}>
          Style
        </div>
        <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
          {PIN_SHAPES.map((s) => (
            <button
              key={s}
              onClick={() => setShape(s)}
              className={`pin-shape-btn ${shape === s ? "selected" : ""}`}
            >
              <div
                dangerouslySetInnerHTML={{ __html: pinIconHtml(color, s) }}
                style={{ display: "flex", justifyContent: "center", marginBottom: 3 }}
              />
              <div className="muted" style={{ fontSize: 10.5, textTransform: "capitalize" }}>
                {s}
              </div>
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn" style={{ flex: 1, justifyContent: "center" }} onClick={() => onSave(color, shape)}>
            Save
          </button>
          <button className="btn-ghost btn" style={{ flex: 1, justifyContent: "center" }} onClick={onReset}>
            Reset to default
          </button>
        </div>
      </div>
    </div>
  );
}
