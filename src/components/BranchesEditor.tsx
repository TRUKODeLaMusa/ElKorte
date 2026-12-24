"use client";

import { useState } from "react";
import { Check, MapPin, Pencil, Plus, Trash2, X } from "lucide-react";
import { Branch, Tenant } from "@/lib/types";
import { useElKorte } from "@/lib/store";

interface BranchDraft {
  id?: string;
  name: string;
  address: string;
  mapsUrl: string;
}

const EMPTY_DRAFT: BranchDraft = {
  name: "",
  address: "",
  mapsUrl: "",
};

export function BranchesEditor({
  tenant,
  branches,
}: {
  tenant: Tenant;
  branches: Branch[];
}) {
  const { upsertBranch, deleteBranch } = useElKorte();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [draft, setDraft] = useState<BranchDraft>(EMPTY_DRAFT);
  const [error, setError] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const startEdit = (br: Branch) => {
    setShowAdd(false);
    setError("");
    setConfirmDeleteId(null);
    setEditingId(br.id);
    setDraft({
      id: br.id,
      name: br.name,
      address: br.address,
      mapsUrl: br.mapsUrl,
    });
  };

  const startAdd = () => {
    setEditingId(null);
    setError("");
    setConfirmDeleteId(null);
    setDraft(EMPTY_DRAFT);
    setShowAdd(true);
  };

  const handleSave = () => {
    if (!draft.name.trim() || !draft.address.trim()) {
      setError("Ingresa el nombre y la dirección de la sede.");
      return;
    }
    upsertBranch({
      id: editingId || undefined,
      tenantId: tenant.id,
      name: draft.name,
      address: draft.address,
      mapsUrl: draft.mapsUrl || "https://maps.google.com",
    });
    setEditingId(null);
    setShowAdd(false);
    setDraft(EMPTY_DRAFT);
    setError("");
  };

  return (
    <section className="no-print rounded-2xl border border-[#1F242B] bg-[#161A1E] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-display text-base font-bold">
            <MapPin className="h-4 w-4 text-[#D4FF00]" />
            Sedes / Sucursales ({branches.length})
          </h2>
          <p className="text-[11px] text-[#9CA3AF]">
            Administra tus sedes físicas. Si tienes más de una, tus clientes podrán elegir sede al reservar.
          </p>
        </div>
        <button
          type="button"
          onClick={startAdd}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#D4FF00] px-3.5 py-2 text-xs font-bold text-[#0B0D0F] hover:brightness-105"
        >
          <Plus className="h-3.5 w-3.5" /> Nueva sede
        </button>
      </div>

      {(showAdd || editingId) && (
        <div className="rounded-xl border border-[#D4FF00]/60 bg-[#0B0D0F] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#D4FF00]">
              {editingId ? "Editar sede" : "Agregar nueva sede"}
            </span>
            <button
              type="button"
              onClick={() => {
                setShowAdd(false);
                setEditingId(null);
                setError("");
              }}
              className="text-[#9CA3AF] hover:text-[#F4F1EA]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="Nombre (ej. Sede Chacao)"
              className="rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-xs text-[#F4F1EA]"
            />
            <input
              value={draft.mapsUrl}
              onChange={(e) => setDraft({ ...draft, mapsUrl: e.target.value })}
              placeholder="Link Google Maps (opcional)"
              className="rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-xs text-[#F4F1EA]"
            />
          </div>
          <input
            value={draft.address}
            onChange={(e) => setDraft({ ...draft, address: e.target.value })}
            placeholder="Dirección completa"
            className="w-full rounded-lg border border-[#1F242B] bg-[#161A1E] px-3 py-2 text-xs text-[#F4F1EA]"
          />
          {error && <div className="text-[11px] font-semibold text-red-400">{error}</div>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowAdd(false);
                setEditingId(null);
                setError("");
              }}
              className="rounded-lg border border-[#1F242B] px-3 py-1.5 text-xs font-semibold text-[#9CA3AF]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1 rounded-lg bg-[#D4FF00] px-4 py-1.5 text-xs font-bold text-[#0B0D0F]"
            >
              <Check className="h-3.5 w-3.5" /> Guardar sede
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-2.5 sm:grid-cols-2">
        {branches.map((br) => (
          <div
            key={br.id}
            className="flex items-start justify-between gap-3 rounded-xl border border-[#1F242B] bg-[#0B0D0F] p-3.5"
          >
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-[#F4F1EA]">
                {br.name}
              </div>
              <div className="mt-0.5 text-[11px] text-[#9CA3AF]">{br.address}</div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => startEdit(br)}
                className="inline-flex items-center gap-1 rounded-md border border-[#1F242B] bg-[#161A1E] px-2 py-1 text-[10px] font-bold text-[#D4FF00]"
              >
                <Pencil className="h-3 w-3" /> Editar
              </button>
              {branches.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    if (confirmDeleteId === br.id) {
                      deleteBranch(br.id);
                      setConfirmDeleteId(null);
                    } else {
                      setConfirmDeleteId(br.id);
                    }
                  }}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-bold ${
                    confirmDeleteId === br.id
                      ? "border-red-500 bg-red-600 text-white"
                      : "border-[#1F242B] bg-[#161A1E] text-[#9CA3AF] hover:text-red-400"
                  }`}
                >
                  <Trash2 className="h-3 w-3" />
                  {confirmDeleteId === br.id ? "¿Seguro?" : ""}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
