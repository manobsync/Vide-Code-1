import { useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { Store } from '../types/grocery';
import { SCHEMA_LIMITS } from '../lib/validation';

interface StoreManageSheetProps {
  stores: Store[];
  itemCountByStore: Map<string, number>;
  onCreateStore: (name: string) => Promise<void>;
  onRenameStore: (storeId: string, name: string) => Promise<void>;
  onDeleteStore: (storeId: string) => Promise<void>;
  onClose: () => void;
}

export function StoreManageSheet({
  stores,
  itemCountByStore,
  onCreateStore,
  onRenameStore,
  onDeleteStore,
  onClose,
}: StoreManageSheetProps) {
  const [newStoreName, setNewStoreName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newStoreName.trim();
    if (!trimmed) {
      setError('Enter a store name.');
      return;
    }
    if (
      stores.some((s) => s.name.toLowerCase() === trimmed.toLowerCase())
    ) {
      setError('That store already exists.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onCreateStore(trimmed);
      setNewStoreName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add store.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRename = async (storeId: string) => {
    const trimmed = editingName.trim();
    if (!trimmed) {
      setError('Store name cannot be empty.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onRenameStore(storeId, trimmed);
      setEditingId(null);
      setEditingName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rename store.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (storeId: string) => {
    setBusy(true);
    setError('');
    try {
      await onDeleteStore(storeId);
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete store.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#161B18]/45 backdrop-blur-[2px] p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manage-stores-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[85vh] flex flex-col bg-white rounded-t-3xl sm:rounded-2xl border border-[#E3E7E3] shadow-xl animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 pb-4 border-b border-[#E3E7E3] shrink-0">
          <div className="w-10 h-1 bg-[#CBD2CB] rounded-full mx-auto mb-4 sm:hidden" />
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2
                id="manage-stores-title"
                className="font-display text-lg font-bold text-[#161B18]"
              >
                Manage stores
              </h2>
              <p className="mt-0.5 text-xs text-[#69746D]">
                Add custom stores, rename, or remove ones you don&apos;t use.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close manage stores"
              className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-[#4D5751] hover:bg-[#F0F2F0] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <form onSubmit={handleAdd} className="flex items-stretch gap-2">
            <label htmlFor="new-store-name" className="sr-only">
              New store name
            </label>
            <input
              id="new-store-name"
              type="text"
              value={newStoreName}
              onChange={(e) => {
                setNewStoreName(e.target.value);
                if (error) setError('');
              }}
              maxLength={SCHEMA_LIMITS.STORE_NAME_MAX}
              placeholder="New store (e.g., Trader Joe’s)"
              className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl border border-[#CBD2CB] bg-white text-sm text-[#161B18] placeholder:text-[#69746D] focus:outline-none focus:ring-2 focus:ring-[#1F5E43]/25 focus:border-[#1F5E43]"
            />
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] px-4 rounded-xl bg-[#1F5E43] text-white text-sm font-semibold hover:bg-[#184B35] disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </form>

          {error && <p className="text-xs text-[#B4342D]">{error}</p>}

          <div className="divide-y divide-[#ECEFEC] border border-[#E3E7E3] rounded-xl overflow-hidden">
            {stores.length === 0 ? (
              <p className="p-4 text-sm text-[#69746D] text-center">
                No stores yet. Add one above.
              </p>
            ) : (
              stores.map((store) => {
                const count = itemCountByStore.get(store.id) ?? 0;
                const isEditing = editingId === store.id;
                const isConfirmingDelete = confirmDeleteId === store.id;

                return (
                  <div key={store.id} className="p-3 bg-white">
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          maxLength={SCHEMA_LIMITS.STORE_NAME_MAX}
                          autoFocus
                          className="flex-1 min-w-0 min-h-[40px] px-3 rounded-lg border border-[#1F5E43] text-sm text-[#161B18] focus:outline-none focus:ring-2 focus:ring-[#1F5E43]/25"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleSaveRename(store.id);
                            } else if (e.key === 'Escape') {
                              setEditingId(null);
                            }
                          }}
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSaveRename(store.id)}
                          aria-label="Save store name"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-[#1F5E43] text-white hover:bg-[#184B35] cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          aria-label="Cancel rename"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#4D5751] hover:bg-[#F0F2F0] cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : isConfirmingDelete ? (
                      <div className="flex flex-col gap-2">
                        <p className="text-xs text-[#4D5751]">
                          Delete <span className="font-semibold text-[#161B18]">{store.name}</span>?
                          {count > 0
                            ? ` Its ${count} ${count === 1 ? 'item' : 'items'} will move back to Inbox.`
                            : ''}
                        </p>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[38px] px-3 rounded-lg text-xs font-medium text-[#4D5751] hover:bg-[#F0F2F0] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDelete(store.id)}
                            className="min-h-[38px] px-3 rounded-lg bg-[#B4342D] text-white text-xs font-semibold hover:bg-[#9B2A24] cursor-pointer"
                          >
                            Delete store
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 pl-1">
                          <div className="text-sm font-medium text-[#161B18] truncate">
                            {store.name}
                          </div>
                          <div className="text-xs text-[#69746D] tabular-nums">
                            {count === 0
                              ? 'No active items'
                              : `${count} ${count === 1 ? 'item' : 'items'}`}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(store.id);
                              setEditingName(store.name);
                              setConfirmDeleteId(null);
                              setError('');
                            }}
                            aria-label={`Rename ${store.name}`}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#4D5751] hover:bg-[#F0F2F0] hover:text-[#161B18] cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(store.id);
                              setEditingId(null);
                              setError('');
                            }}
                            aria-label={`Delete ${store.name}`}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#69746D] hover:bg-[#FCECEB] hover:text-[#B4342D] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
