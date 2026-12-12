"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  LuPlus,
  LuSearch,
  LuPencil,
  LuX,
  LuRefreshCw,
  LuChevronLeft,
  LuChevronRight,
  LuLayers,
  LuTrash2,
} from "react-icons/lu";

import CategoryImageUploader from "@/components/categories/category-image-uploader";

import CustomSelect from "@/components/ui/custom-select";

import {
  cleanupUnusedCloudinaryImages,
  getCloudinaryPublicIdFromUrl,
} from "@/lib/cloudinary-asset";

type Category = {
  _id: string;
  name: string;
  slug: string;
  images?: {
    women?: string;
    men?: string;
    default?: string;
  };
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

type CategoryResponse = {
  success: boolean;
  message: string;
  data: {
    categories: Category[];
    pagination: Pagination;
  };
};

type CategoryForm = {
  name: string;
  women: string;
  men: string;
  default: string;
  isActive: boolean;
};

type CategoryImageSet = {
  women: string;
  men: string;
  default: string;
};

const emptyForm: CategoryForm = {
  name: "",
  women: "",
  men: "",
  default: "",
  isActive: true,
};

const initialPagination: Pagination = {
  page: 1,
  limit: 12,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [pagination, setPagination] = useState<Pagination>(initialPagination);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  const [form, setForm] = useState<CategoryForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");

  const [cleanupError, setCleanupError] = useState("");
  const [isCleaningImages, setIsCleaningImages] = useState(false);

  const [uploadingImages, setUploadingImages] = useState<
    Record<string, boolean>
  >({});

  const originalImagesRef = useRef<CategoryImageSet | null>(null);
  const uploadedImageUrlsRef = useRef<Set<string>>(new Set());

  const pendingCleanupPublicIdsRef = useRef<Set<string>>(new Set());
  const cleanupLockRef = useRef(false);

  async function retryPendingCategoryImageCleanup(): Promise<boolean> {
    if (cleanupLockRef.current) return false;

    const publicIds = [...pendingCleanupPublicIdsRef.current];

    if (publicIds.length === 0) {
      setCleanupError("");
      return true;
    }

    cleanupLockRef.current = true;
    setIsCleaningImages(true);
    setCleanupError("");

    try {
      const cleanup = await cleanupUnusedCloudinaryImages(
        "category",
        publicIds,
      );

      const failedIds = new Set(cleanup.failed.map((item) => item.publicId));

      for (const publicId of publicIds) {
        if (!failedIds.has(publicId)) {
          pendingCleanupPublicIdsRef.current.delete(publicId);
        }
      }

      if (cleanup.failed.length > 0) {
        console.warn("Category cleanup failures:", cleanup.failed);

        setCleanupError(
          `${cleanup.failed.length} image(s) are still waiting for Cloudinary cleanup. Please retry.`,
        );

        return false;
      }

      return true;
    } catch (error) {
      console.error("Category image cleanup failed:", error);

      setCleanupError(
        error instanceof Error
          ? error.message
          : "Unable to clean up category images. Please retry.",
      );

      return false;
    } finally {
      cleanupLockRef.current = false;
      setIsCleaningImages(false);
    }
  }

  async function cleanupUploadedCategoryImages(
    imageUrls: string[],
  ): Promise<boolean> {
    const uniqueUrls = [...new Set(imageUrls)].filter((url) =>
      uploadedImageUrlsRef.current.has(url),
    );

    const publicIds = uniqueUrls.map((url) =>
      getCloudinaryPublicIdFromUrl(url, "category"),
    );

    if (publicIds.some((id) => !id)) {
      setCleanupError(
        "Some uploaded images could not be identified for cleanup.",
      );
      return false;
    }

    publicIds.forEach((id) => {
      if (id) pendingCleanupPublicIdsRef.current.add(id);
    });

    const cleaned = await retryPendingCategoryImageCleanup();

    if (cleaned) {
      uniqueUrls.forEach((url) => uploadedImageUrlsRef.current.delete(url));
    }

    return cleaned;
  }

  function handleImageUploadingChange(
    key: "women" | "men" | "default",
    uploading: boolean,
  ) {
    setUploadingImages((current) => ({
      ...current,
      [key]: uploading,
    }));
  }

  const isAnyImageUploading = Object.values(uploadingImages).some(Boolean);

  const fetchCategories = useCallback(async () => {
    const params = new URLSearchParams({
      page: String(page),
      limit: "12",
      sort: "name-asc",
    });

    if (search) params.set("search", search);
    if (status) params.set("isActive", status);

    const response = await fetch(`/api/categories?${params}`, {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });

    if (response.status === 401) {
      window.location.replace(
        `/session/refresh?returnTo=${encodeURIComponent("/categories")}`,
      );
      return null;
    }

    const result = (await response.json()) as CategoryResponse;

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to load categories.");
    }

    return result.data;
  }, [page, search, status]);

  useEffect(() => {
    let cancelled = false;

    fetchCategories()
      .then((data) => {
        if (cancelled || !data) return;

        setCategories(data.categories);
        setPagination(data.pagination);
        setError("");
      })
      .catch((err: unknown) => {
        if (cancelled) return;

        setError(
          err instanceof Error ? err.message : "Unable to load categories.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fetchCategories, refreshKey]);

  function openCreateForm() {
    if (formOpen || saving || isAnyImageUploading || isCleaningImages) {
      return;
    }

    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setNotice("");
    setUploadingImages({});
    setFormOpen(true);
    originalImagesRef.current = null;
    uploadedImageUrlsRef.current.clear();
  }

  function openEditForm(category: Category) {
    if (formOpen || saving || isAnyImageUploading || isCleaningImages) {
      return;
    }

    setEditingId(category._id);
    originalImagesRef.current = {
      women: category.images?.women ?? "",
      men: category.images?.men ?? "",
      default: category.images?.default ?? "",
    };

    uploadedImageUrlsRef.current.clear();
    setForm({
      name: category.name,
      women: category.images?.women ?? "",
      men: category.images?.men ?? "",
      default: category.images?.default ?? "",
      isActive: category.isActive,
    });
    setError("");
    setNotice("");
    setUploadingImages({});
    setFormOpen(true);
  }

  async function closeForm() {
    if (
      saving ||
      isAnyImageUploading ||
      isCleaningImages ||
      cleanupLockRef.current
    ) {
      return;
    }

    const uploadedUrls = [...uploadedImageUrlsRef.current];

    const cleaned = await cleanupUploadedCategoryImages(uploadedUrls);

    if (!cleaned) return;

    setFormOpen(false);
    setEditingId(null);
    setForm(emptyForm);
    setUploadingImages({});
    setCleanupError("");

    originalImagesRef.current = null;
    uploadedImageUrlsRef.current.clear();
  }

  function updateForm<K extends keyof CategoryForm>(
    key: K,
    value: CategoryForm[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) return;

    if (isAnyImageUploading) {
      setError("Please wait until all image uploads are complete.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    const images = editingId
      ? {
          women: form.women.trim() || null,
          men: form.men.trim() || null,
          default: form.default.trim() || null,
        }
      : {
          ...(form.women.trim() ? { women: form.women.trim() } : {}),
          ...(form.men.trim() ? { men: form.men.trim() } : {}),
          ...(form.default.trim() ? { default: form.default.trim() } : {}),
        };

    const payload = editingId
      ? {
          name: form.name.trim(),
          images,
          isActive: form.isActive,
        }
      : {
          name: form.name.trim(),
          ...(Object.keys(images).length > 0 ? { images } : {}),
          isActive: form.isActive,
        };

    try {
      const response = await fetch(
        editingId ? `/api/categories/${editingId}` : "/api/categories",
        {
          method: editingId ? "PATCH" : "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(payload),
        },
      );

      if (response.status === 401) {
        window.location.replace(
          `/session/refresh?returnTo=${encodeURIComponent("/categories")}`,
        );
        return;
      }

      const result = (await response.json()) as {
        success: boolean;
        message: string;
      };

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to save category.");
      }

      // Collect URLs retained by the successfully saved category.
      const retainedUrls = new Set(
        [form.women, form.men, form.default]
          .map((url) => url.trim())
          .filter(Boolean),
      );

      // Previously saved images that were removed or replaced.
      const removedOriginalUrls = originalImagesRef.current
        ? Object.values(originalImagesRef.current).filter(
            (url) => url && !retainedUrls.has(url),
          )
        : [];

      // Newly uploaded images that were not retained.
      const removedUploadedUrls = [...uploadedImageUrlsRef.current].filter(
        (url) => !retainedUrls.has(url),
      );

      // Add all removed assets to persistent in-memory retry tracking.
      const removedPublicIds = [
        ...new Set(
          [...removedOriginalUrls, ...removedUploadedUrls]
            .map((url) => getCloudinaryPublicIdFromUrl(url, "category"))
            .filter((id): id is string => Boolean(id)),
        ),
      ];

      removedPublicIds.forEach((id) =>
        pendingCleanupPublicIdsRef.current.add(id),
      );

      // The retained uploads now belong to the saved category.
      for (const url of retainedUrls) {
        uploadedImageUrlsRef.current.delete(url);
      }

      // Retry cleanup without undoing the successful category save.
      const cleanupSuccessful = await retryPendingCategoryImageCleanup();

      const successMessage = editingId
        ? "Category updated successfully."
        : "Category created successfully.";

      setNotice(
        cleanupSuccessful
          ? successMessage
          : `${successMessage} Some unused images still require Cloudinary cleanup.`,
      );

      originalImagesRef.current = null;
      uploadedImageUrlsRef.current.clear();

      setFormOpen(false);
      setEditingId(null);
      setForm(emptyForm);

      setLoading(true);
      setRefreshKey((current) => current + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save category.");
    } finally {
      setSaving(false);
    }
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextSearch = searchInput.trim();

    setError("");
    setNotice("");
    setLoading(true);
    setPage(1);

    if (nextSearch === search && page === 1) {
      setRefreshKey((current) => current + 1);
      return;
    }

    setSearch(nextSearch);
  }

  function handleStatusChange(value: string) {
    setError("");
    setNotice("");
    setLoading(true);
    setPage(1);
    setStatus(value);
  }

  async function handleDeleteCategory(category: Category) {
    if (deletingId !== null) return;

    const confirmed = window.confirm(
      `Are you sure you want to permanently delete "${category.name}"?\n\n` +
        "This action cannot be undone. All unused category images will also be deleted from Cloudinary.\n\n" +
        "Categories used by products or homepage configuration cannot be deleted.",
    );

    if (!confirmed) return;

    setDeletingId(category._id);
    setDeleteError("");
    setError("");
    setNotice("");

    try {
      const response = await fetch(`/api/categories/${category._id}`, {
        method: "DELETE",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      if (response.status === 401) {
        window.location.replace(
          `/session/refresh?returnTo=${encodeURIComponent("/categories")}`,
        );
        return;
      }

      const result = (await response.json()) as {
        success: boolean;
        message: string;
        data?: {
          deleted?: boolean;
          imageCleanup?: {
            deleted: number;
            alreadyDeleted: number;
            failed: Array<{
              publicId: string;
              message: string;
            }>;
          };
        };
      };

      if (!response.ok || !result.success || !result.data?.deleted) {
        throw new Error(result.message || "Unable to delete category.");
      }

      const failedImages = result.data.imageCleanup?.failed ?? [];

      if (failedImages.length > 0) {
        setNotice(
          `Category deleted, but ${failedImages.length} image(s) could not be removed from Cloudinary. Cleanup will need attention.`,
        );

        console.warn("Category image cleanup failures:", failedImages);
      } else {
        setNotice("Category deleted successfully.");
      }

      setLoading(true);
      setRefreshKey((current) => current + 1);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Unable to delete category.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  function refreshCategories() {
    setLoading(true);
    setError("");
    setNotice("");
    setRefreshKey((current) => current + 1);
  }

  async function handleCategoryImageChange(
    key: "women" | "men" | "default",
    nextUrl: string,
  ) {
    const previousUrl = form[key];

    updateForm(key, nextUrl);

    if (
      !previousUrl ||
      previousUrl === nextUrl ||
      !uploadedImageUrlsRef.current.has(previousUrl)
    ) {
      return;
    }

    const isUsedElsewhere = (
      Object.keys(form) as Array<keyof CategoryForm>
    ).some(
      (field) =>
        (field === "women" || field === "men" || field === "default") &&
        field !== key &&
        form[field] === previousUrl,
    );

    if (!isUsedElsewhere) {
      await cleanupUploadedCategoryImages([previousUrl]);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#85857e]">
            Catalogue management
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tighter sm:text-4xl">
            Categories
          </h1>
          <p className="mt-3 max-w-xl text-sm font-medium leading-6 text-[#77776f]">
            Create and manage product categories, images and availability.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          disabled={formOpen || saving || isCleaningImages}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#171717] px-5 text-xs font-bold text-white hover:bg-[#363636]"
        >
          <LuPlus size={16} />
          Add category
        </button>
      </div>

      {notice && (
        <p
          role="status"
          className="border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-800"
        >
          {notice}
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={refreshCategories}
            className="flex items-center gap-2 text-xs font-bold"
          >
            <LuRefreshCw size={14} />
            Retry
          </button>
        </div>
      )}

      {deleteError && (
        <div
          role="alert"
          className="border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
        >
          {deleteError}
        </div>
      )}

      {cleanupError && (
        <div
          role="alert"
          className="flex flex-col gap-3 border border-red-200 bg-red-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm font-medium text-red-700">{cleanupError}</p>

          <button
            type="button"
            onClick={() => void retryPendingCategoryImageCleanup()}
            disabled={isCleaningImages}
            className="shrink-0 text-xs font-bold text-red-700 underline disabled:opacity-50"
          >
            {isCleaningImages ? "Retrying..." : "Retry cleanup"}
          </button>
        </div>
      )}

      {formOpen && (
        <section className="rounded-2xl border border-[#e5e5e0] bg-white p-5 sm:p-7">
          <div className="mb-6 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold">
                {editingId ? "Edit category" : "Create category"}
              </h2>
              <p className="mt-1 text-xs text-[#85857e]">
                Add a category name and optional department images.
              </p>
            </div>

            <button
              type="button"
              onClick={closeForm}
              disabled={saving}
              aria-label="Close category form"
              className="flex size-9 items-center justify-center rounded-lg border border-[#e5e5e0] hover:bg-[#f7f7f5]"
            >
              <LuX size={17} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="category-name"
                className="mb-2 block text-xs font-bold"
              >
                Category name
              </label>
              <input
                id="category-name"
                required
                minLength={1}
                maxLength={100}
                value={form.name}
                onChange={(event) => updateForm("name", event.target.value)}
                placeholder="e.g. Training Tops"
                className="h-11 w-full rounded-lg border border-[#e5e5e0] px-3 text-sm outline-none focus:border-[#777]"
              />
              <p className="mt-2 text-[11px] text-[#85857e]">
                The URL slug will be generated automatically.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold">Category Images</h3>
                <p className="mt-1 text-[11px] leading-5 text-[#85857e]">
                  Upload images for each department. All images are optional
                  when creating or editing a category. A suitable image is
                  required before featuring the category on the homepage.
                </p>
              </div>

              <div className="grid gap-5 md:grid-cols-3">
                <CategoryImageUploader
                  label="Women Image"
                  value={form.women}
                  onChange={(value) =>
                    void handleCategoryImageChange("women", value)
                  }
                  onUploadComplete={(url) =>
                    uploadedImageUrlsRef.current.add(url)
                  }
                  onUploadingChange={(uploading) =>
                    handleImageUploadingChange("women", uploading)
                  }
                  disabled={saving}
                />

                <CategoryImageUploader
                  label="Men Image"
                  value={form.men}
                  onChange={(value) =>
                    void handleCategoryImageChange("men", value)
                  }
                  onUploadComplete={(url) =>
                    uploadedImageUrlsRef.current.add(url)
                  }
                  onUploadingChange={(uploading) =>
                    handleImageUploadingChange("men", uploading)
                  }
                  disabled={saving}
                />

                <CategoryImageUploader
                  label="Default Image"
                  value={form.default}
                  onChange={(value) =>
                    void handleCategoryImageChange("default", value)
                  }
                  onUploadComplete={(url) =>
                    uploadedImageUrlsRef.current.add(url)
                  }
                  onUploadingChange={(uploading) =>
                    handleImageUploadingChange("default", uploading)
                  }
                  disabled={saving}
                />
              </div>
            </div>

            <label className="flex items-center gap-3 text-sm font-semibold">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(event) =>
                  updateForm("isActive", event.target.checked)
                }
                className="size-4 accent-[#171717]"
              />
              Category is active
            </label>

            <div className="flex flex-wrap gap-3 border-t border-[#eeeeea] pt-5">
              <button
                type="submit"
                disabled={saving || isAnyImageUploading || isCleaningImages}
                className="h-11 rounded-lg bg-[#171717] px-6 text-xs font-bold text-white hover:bg-[#363636] disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save changes"
                    : "Create category"}
              </button>

              <button
                type="button"
                onClick={closeForm}
                disabled={saving || isAnyImageUploading || isCleaningImages}
                className="h-11 rounded-lg border border-[#e5e5e0] px-6 text-xs font-bold hover:bg-[#f7f7f5]"
              >
                {isCleaningImages ? "Cleaning images..." : "Cancel"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="space-y-4 rounded-2xl border border-[#e5e5e0] bg-white p-4 sm:p-5 md:p-10">
        <form
          onSubmit={handleSearch}
          className="flex flex-col items-center gap-3 sm:flex-row"
        >
          <div className="flex items-center w-full gap-3">
            <div className="relative flex-1">
              <LuSearch
                aria-hidden="true"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#85857e]"
                size={16}
              />
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                maxLength={80}
                placeholder="Search category name..."
                className="h-11 w-full rounded-lg border border-[#e5e5e0] pl-10 pr-3 text-sm outline-none focus:border-[#777]"
              />
            </div>

            <button
              type="submit"
              className="h-11 rounded-lg bg-[#171717] px-6 text-xs font-bold text-white"
            >
              Search
            </button>
          </div>

          <div className="w-full sm:w-48">
            <CustomSelect
              label=""
              value={status}
              onChange={handleStatusChange}
              options={[
                { label: "All Categories", value: "" },
                { label: "Active", value: "true" },
                { label: "Inactive", value: "false" },
              ]}
              placeholder="All Categories"
            />
          </div>
        </form>

        <div className="flex items-center justify-between border-b border-[#eeeeea] pb-4">
          <div>
            <h2 className="text-sm font-bold">Category list</h2>
            <p className="mt-1 text-[11px] text-[#85857e]">
              {loading ? "Loading..." : `${pagination.total} categories`}
            </p>
          </div>
          <LuLayers size={19} className="text-[#85857e]" />
        </div>

        {loading ? (
          <div className="flex min-h-48 items-center justify-center text-xs font-semibold text-[#85857e]">
            Loading categories...
          </div>
        ) : categories.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center text-center">
            <LuLayers size={28} className="text-[#aaa]" />
            <p className="mt-3 text-sm font-bold">No categories found</p>
            <p className="mt-1 text-xs text-[#85857e]">
              Try another search or create a category.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#eeeeea]">
            {categories.map((category) => (
              <article
                key={category._id}
                className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-bold">
                    {category.name}
                  </h3>
                  <p className="mt-1 text-xs text-[#85857e]">
                    /{category.slug}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-semibold text-[#77776f]">
                    <span>
                      Women image: {category.images?.women ? "Yes" : "No"}
                    </span>
                    <span>·</span>
                    <span>
                      Men image: {category.images?.men ? "Yes" : "No"}
                    </span>
                    <span>·</span>
                    <span>
                      Default image: {category.images?.default ? "Yes" : "No"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <span
                    className={`rounded-full px-3 py-1 text-[10px] font-bold ${
                      category.isActive
                        ? "bg-green-50 text-green-700"
                        : "bg-[#f1f1ee] text-[#77776f]"
                    }`}
                  >
                    {category.isActive ? "Active" : "Inactive"}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditForm(category)}
                      disabled={
                        formOpen ||
                        deletingId !== null ||
                        saving ||
                        isCleaningImages
                      }
                      className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#e5e5e0] px-3 text-xs font-bold hover:bg-[#f7f7f5] disabled:opacity-40"
                    >
                      <LuPencil size={14} />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDeleteCategory(category)}
                      disabled={
                        formOpen ||
                        deletingId !== null ||
                        saving ||
                        isCleaningImages
                      }
                      aria-label={`Delete ${category.name}`}
                      title="Delete category"
                      className="inline-flex size-9 items-center justify-center rounded-lg border border-red-200 text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {deletingId === category._id ? (
                        <span className="size-4 animate-spin rounded-full border-2 border-red-200 border-t-red-600" />
                      ) : (
                        <LuTrash2 size={16} />
                      )}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {!loading && pagination.total > 0 && (
          <div className="flex flex-col gap-3 border-t border-[#eeeeea] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11px] font-semibold text-[#85857e]">
              Page {pagination.page} of {Math.max(1, pagination.totalPages)}
              {" · "}
              {pagination.total} total
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!pagination.hasPreviousPage}
                onClick={() => {
                  setLoading(true);
                  setPage((current) => current - 1);
                }}
                aria-label="Previous page"
                className="flex size-9 items-center justify-center rounded-lg border border-[#e5e5e0] disabled:opacity-30"
              >
                <LuChevronLeft size={17} />
              </button>
              <button
                type="button"
                disabled={!pagination.hasNextPage}
                onClick={() => {
                  setLoading(true);
                  setPage((current) => current + 1);
                }}
                aria-label="Next page"
                className="flex size-9 items-center justify-center rounded-lg border border-[#e5e5e0] disabled:opacity-30"
              >
                <LuChevronRight size={17} />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
