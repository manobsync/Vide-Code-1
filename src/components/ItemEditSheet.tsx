import { useState, type FormEvent } from 'react';
import { Trash2, X } from 'lucide-react';
import type { GroceryItem, Store } from '../types/grocery';
import { SCHEMA_LIMITS } from '../lib/validation';

interface ItemEditSheetProps {
  item: GroceryItem;
  stores: Store[];
  onSave: (
    itemId: string,
    updates: { name: string; specs_note: string; store_id: string | null },
  ) => Promise<void>;
  onDelete: (itemId: string) => Promise<void>;
  onClose: () => void;
}

export function ItemEditSheet({
  item,
  stores,
  onSave,
  onDelete,
  onClose,
}: ItemEditSheetProps) {
  const [name, setName] = useState(item.name);
  const [specsNote, setSpecsNote] = useState(item.specs_note);
  const [storeId, setStoreId] = useState<string | null>(item.store_id);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Item name is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(item.id, {
        name: trimmed,
        specs_note: specsNote,
        store_id: storeId,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save changes.');
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      await onDelete(item.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete item.');
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#161B18]/45 backdrop-blur-[2px] p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-item-title"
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
              id="edit-item-title"
              className="font-display text-lg font-bold text-[#161B18]"
            >
              Edit item
            </h2>
            <p className="mt-0.5 text-xs text-[#69746D]">
              Added by {item.added_by}
              {item.linked_staple_id ? ' · Linked staple' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit sheet"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-[#4D5751] hover:bg-[#F0F2F0] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="edit-item-name"
              className="block text-xs font-medium text-[#4D5751] mb-1.5"
            >
              Item Name
            </label>
            <input
              id="edit-item-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              maxLength={SCHEMA_LIMITS.ITEM_NAME_MAX}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CBD2CB] bg-white text-sm text-[#161B18] focus:outline-none focus:ring-2 focus:ring-[#1F5E43]/25 focus:border-[#1F5E43]"
            />
          </div>

          <div>
            <label
              htmlFor="edit-item-specs"
              className="block text-xs font-medium text-[#4D5751] mb-1.5"
            >
              Specs / Note
            </label>
            <input
              id="edit-item-specs"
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
              List
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setStoreId(null)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  storeId === null
                    ? 'bg-[#161B18] text-white'
                    : 'bg-[#F0F2F0] text-[#4D5751] hover:bg-[#E3E7E3]'
                }`}
              >
                Unassigned (Inbox)
              </button>
              {stores.map((store) => (
                <button
                  key={store.id}
                  type="button"
                  onClick={() => setStoreId(store.id)}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    storeId === store.id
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
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="min-h-[44px] px-3 rounded-xl text-sm font-medium text-[#B4342D] hover:bg-[#FCECEB] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Remove
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={handleDelete}
                className="min-h-[44px] px-4 rounded-xl bg-[#B4342D] text-white text-sm font-semibold hover:bg-[#9B2A24] transition-colors cursor-pointer"
              >
                Confirm remove
              </button>
            )}

            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-6 rounded-xl bg-[#1F5E43] text-white text-sm font-semibold hover:bg-[#184B35] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
