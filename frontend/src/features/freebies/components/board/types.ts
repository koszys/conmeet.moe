import type { Freebie, Vendor } from '../../types';

export type FilterTab = 'all' | 'saved' | 'uploaded';

export interface FreebieCounts {
  all: number;
  saved: number;
  unclaimed: number;
  claimed: number;
  uploaded: number;
}

export type BoardRefreshStatus = 'idle' | 'refreshing' | 'success';

export interface FreebieBoardState {
  activeTab: FilterTab;
  setActiveTab: (tab: FilterTab) => void;
  selectedVendor: number | undefined;
  setSelectedVendor: (vendorId: number | undefined) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  debouncedSearch: string;
  allCondensed: boolean;
  isCardCondensed: (id: number) => boolean;
  handleToggleCardCondensed: (id: number) => void;
  handleToggleAllCondensed: () => void;
  handleTabClick: (tab: FilterTab) => void;
  handleClearFilters: () => void;
  isFiltered: boolean;
  counts: FreebieCounts;
  vendors: Vendor[] | undefined;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  page: number;
  setPage: (page: number) => void;
  totalPages: number;
  refreshStatus: BoardRefreshStatus;
  refreshBoard: () => Promise<void>;
  // Partitions
  allDrops: Freebie[];
  unsavedDrops: Freebie[];
  savedDrops: Freebie[];
  uploadedDrops: Freebie[];
  unclaimedSaved: Freebie[];
  claimedSaved: Freebie[];
  // Accordion state
  isAvailableCollapsed: boolean;
  setIsAvailableCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  isSavedCollapsed: boolean;
  setIsSavedCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  isToClaimCollapsed: boolean;
  setIsToClaimCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  isClaimedCollapsed: boolean;
  setIsClaimedCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  // Hoisted modal state
  selectedFreebieId: number | null;
  setSelectedFreebieId: (id: number | null) => void;
  selectedFreebie: Freebie | null;
  handleCloseDetail: () => void;
  editingFreebie: Freebie | null;
  setEditingFreebie: (freebie: Freebie | null) => void;
  deletingFreebie: Freebie | null;
  setDeletingFreebie: (freebie: Freebie | null) => void;
}
