import { useState, type FormEvent } from 'react';
import { Trash2, X } from 'lucide-react';
import type { Staple, Store } from '../types/grocery';
import { SCHEMA_LIMITS } from '../lib/validation';

interface StapleEditSheetProps {
  staple: Staple | null;
  stores: Store[];
  onSave: (payload: {
    id?: string;
    name: string;
    specs_note: string;
    default_store_id: string | null;
  }) => Promise<void>;
  onDelete?: (stapleId: string) => Promise<void>;
  onClose: () => void;
}

export function StapleEditSheet({
  staple,
  stores,
  onSave,
  onDelete,
  onClose,
}: StapleEditSheetProps) {
  const [name, setName] = useState(staple?.name ?? '');
  const [specsNote, setSpecsNote] = useState(staple?.specs_note ?? '');
  const [defaultStoreId, setDefaultStoreId] = useState<string | null>(
    staple?.default_store_id ?? null,
  );
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Staple name is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({
        id: staple?.id,
        name: trimmed,
        specs_note: specsNote,
        default_store_id: defaultStoreId,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save staple.');
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!staple || !onDelete) return;
    setSaving(true);
    try {
      await onDelete(staple.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove staple.');
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#161B18]/45 backdrop-blur-[2px] p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staple-sheet-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E3E7E3] shadow-xl p-6 pb-8 sm:pb-6 animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-[#CBD2CB] rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="staple-sheet-title"
              className="font-display text-lg font-bold text-[#161B18]"
            >
              {staple ? 'Edit staple' : 'Add recurring staple'}
            </h2>
            <p className="mt-0.5 text-xs text-[#69746D]">
              Track bulk, fridge, or household items you restock regularly.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close staple sheet"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-[#4D5751] hover:bg-[#F0F2F0] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="staple-name"
              className="block text-xs font-medium text-[#4D5751] mb-1.5"
            >
              Item Name
            </label>
            <input
              id="staple-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              maxLength={SCHEMA_LIMITS.ITEM_NAME_MAX}
              placeholder="e.g., Dish Soap, Jasmine Rice"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CBD2CB] bg-white text-sm text-[#161B18] placeholder:text-[#69746D] focus:outline-none focus:ring-2 focus:ring-[#1F5E43]/25 focus:border-[#1F5E43]"
            />
          </div>

          <div>
            <label
              htmlFor="staple-specs"
              className="block text-xs font-medium text-[#4D5751] mb-1.5"
            >
              Specs / Note
            </label>
            <input
              id="staple-specs"
              type="text"
              value={specsNote}
              onChange={(e) => setSpecsNote(e.target.value)}
              maxLength={SCHEMA_LIMITS.SPECS_NOTE_MAX}
              placeholder="e.g., Kirkland, 1 gal, x2"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CBD2CB] bg-white text-sm text-[#161B18] placeholder:text-[#69746D] focus:outline-none focus:ring-2 focus:ring-[#1F5E43]/25 focus:border-[#1F5E43]"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[#4D5751] mb-1.5">
              Default Store (optional)
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setDefaultStoreId(null)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  defaultStoreId === null
                    ? 'bg-[#161B18] text-white'
                    : 'bg-[#F0F2F0] text-[#4D5751] hover:bg-[#E3E7E3]'
                }`}
              >
                None
              </button>
              {stores.map((store) => (
                <button
                  key={store.id}
                  type="button"
                  onClick={() => setDefaultStoreId(store.id)}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    defaultStoreId === store.id
                      ? 'bg-[#161B18] text-white'
                      : 'bg-[#F0F2F0] text-[#4D5751] hover:bg-[#E3E7E3]'
                  }`}
                >
                  {store.name}
                </button>
              ))}
            </div>
          </div>

          {error && <p className="text-xs text-[#B4342D]">{error}</p>}

          <div className="pt-2 flex items-center justify-between gap-3">
            {staple && onDelete ? (
              !confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="min-h-[44px] px-3 rounded-xl text-sm font-medium text-[#B4342D] hover:bg-[#FCECEB] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleDelete}
                  className="min-h-[44px] px-4 rounded-xl bg-[#B4342D] text-white text-sm font-semibold hover:bg-[#9B2A24] transition-colors cursor-pointer"
                >
                  Confirm delete
                </button>
              )
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-6 rounded-xl bg-[#1F5E43] text-white text-sm font-semibold hover:bg-[#184B35] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : staple ? 'Save changes' : 'Add staple'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
