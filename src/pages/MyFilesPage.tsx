import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  FolderOpen,
  Search,
  Upload,
} from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { useApp } from '../context/AppContext';
import type { OrderFile } from '../data/types';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface AggregatedFile {
  file: OrderFile;
  orderId: string;
  serviceTitle: string;
  orderStatus: string;
}

export function MyFilesPage() {
  const {
    orders,
    isLiveBackend,
    currentUserProfile,
    navigate,
    uploadOrderFile,
    downloadOrderFile,
  } = useApp();

  const [kindFilter, setKindFilter] = useState<'all' | 'deliverable' | 'input'>('all');
  const [orderFilter, setOrderFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [uploadOrderId, setUploadOrderId] = useState<string>('');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const customerOrders = useMemo(
    () =>
      isLiveBackend
        ? currentUserProfile
          ? orders.filter((o) => !o.customerId || o.customerId === currentUserProfile.clerkUserId)
          : []
        : orders.filter((o) => o.customerName === 'Amina Bello'),
    [orders, isLiveBackend, currentUserProfile]
  );

  const activeUploadOrders = useMemo(
    () => customerOrders.filter((o) => o.stageIndex < 10 && o.statusLabel !== 'Declined'),
    [customerOrders]
  );

  const targetUploadOrderId =
    uploadOrderId && activeUploadOrders.some((o) => o.id === uploadOrderId)
      ? uploadOrderId
      : activeUploadOrders[0]?.id ?? '';

  const allFiles = useMemo<AggregatedFile[]>(() => {
    const items: AggregatedFile[] = [];
    customerOrders.forEach((order) => {
      order.files.forEach((file) => {
        items.push({
          file,
          orderId: order.id,
          serviceTitle: order.serviceTitle,
          orderStatus: order.statusLabel,
        });
      });
    });
    return items;
  }, [customerOrders]);

  const deliverableCount = allFiles.filter((i) => i.file.kind === 'deliverable').length;
  const inputCount = allFiles.filter((i) => i.file.kind === 'input').length;

  const filteredFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allFiles.filter((item) => {
      if (kindFilter !== 'all' && item.file.kind !== kindFilter) return false;
      if (orderFilter !== 'ALL' && item.orderId !== orderFilter) return false;
      if (
        q &&
        !item.file.name.toLowerCase().includes(q) &&
        !item.orderId.toLowerCase().includes(q) &&
        !item.serviceTitle.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allFiles, kindFilter, orderFilter, search]);

  const handleQuickUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile || !targetUploadOrderId) return;
    setUploading(true);
    try {
      await uploadOrderFile(
        targetUploadOrderId,
        {
          id: `up-${Date.now()}`,
          name: rawFile.name,
          sizeLabel: formatBytes(rawFile.size),
          uploadedAt: 'Just now',
          uploadedBy: 'customer',
          kind: 'input',
        },
        rawFile
      );
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <PortalLayout title="My Files">
      <div className="flex flex-col gap-6">
        {/* Header & Quick Upload */}
        <section className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1 min-w-0">
            <h2 className="font-headline text-2xl font-bold text-on-surface">
              Your Private Document Vault
            </h2>
            <p className="text-sm text-on-surface-variant max-w-xl">
              Access all documents you uploaded for requests alongside drafts and finished deliverables from OHIS Cyber Space.
            </p>
          </div>

          {activeUploadOrders.length > 0 ? (
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full lg:w-auto min-w-0">
              <select
                aria-label="Choose order for upload"
                value={targetUploadOrderId}
                onChange={(e) => setUploadOrderId(e.target.value)}
                className="w-full sm:w-auto max-w-full sm:max-w-[260px] px-3 py-2.5 rounded-[10px] bg-surface-container-low border border-outline-variant text-xs font-mono font-semibold text-on-surface focus:border-primary focus:outline-none truncate"
              >
                {activeUploadOrders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.id} · {o.serviceTitle}
                  </option>
                ))}
              </select>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={handleQuickUpload}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[10px] bg-primary text-on-primary text-sm font-semibold whitespace-nowrap hover:opacity-90 disabled:opacity-55 transition-opacity"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>{uploading ? 'Uploading...' : 'Upload Supporting File'}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigate('request')}
              className="w-full sm:w-auto inline-flex items-center justify-center px-4 py-2.5 rounded-[10px] bg-primary text-on-primary text-sm font-semibold whitespace-nowrap self-start lg:self-auto"
            >
              Start New Request
            </button>
          )}
        </section>

        {/* Summary & Filters */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter files">
            {[
              { id: 'all' as const, label: `All Files (${allFiles.length})` },
              { id: 'deliverable' as const, label: `Delivered by OHIS Cyber Space (${deliverableCount})` },
              { id: 'input' as const, label: `Uploaded by Me (${inputCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={kindFilter === tab.id}
                onClick={() => setKindFilter(tab.id)}
                className={`px-3.5 py-2 rounded-[10px] text-xs font-semibold transition-colors ${
                  kindFilter === tab.id
                    ? 'bg-[#0B192C] text-white'
                    : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:border-brand-sky'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
            <select
              aria-label="Filter by order"
              value={orderFilter}
              onChange={(e) => setOrderFilter(e.target.value)}
              className="px-3 py-2 rounded-[10px] bg-surface-container-lowest border border-outline-variant text-xs font-semibold text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="ALL">All Orders</option>
              {customerOrders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.id}
                </option>
              ))}
            </select>

            <label className="relative flex items-center flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-on-surface-variant absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search file name..."
                className="w-full pl-9 pr-3 py-2 rounded-[10px] bg-surface-container-lowest border border-outline-variant text-xs text-on-surface focus:border-primary focus:outline-none"
              />
            </label>
          </div>
        </section>

        {/* Files Table */}
        {filteredFiles.length === 0 ? (
          <section className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-10 text-center flex flex-col items-center gap-2">
            <FolderOpen className="w-8 h-8 text-on-surface-variant/60" aria-hidden="true" />
            <p className="text-base font-semibold text-on-surface">No matching files found</p>
            <p className="text-sm text-on-surface-variant max-w-md">
              Uploaded supporting documents and finished deliverables from OHIS Cyber Space will appear here automatically.
            </p>
          </section>
        ) : (
          <section className="bg-surface-container-lowest border border-outline-variant rounded-2xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                    File Name
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                    Order
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                    Category
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                    Size
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                    Uploaded
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-variant text-sm">
                {filteredFiles.map(({ file, orderId, serviceTitle }) => {
                  const isDeliverable = file.kind === 'deliverable';
                  return (
                    <tr key={`${orderId}-${file.id}`} className="hover:bg-surface-container/50">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isDeliverable ? (
                            <CheckCircle2 className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
                          ) : (
                            <FileText className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                          )}
                          <span className="font-medium text-on-surface truncate max-w-[240px]">
                            {file.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => navigate('order-tracking', { orderId })}
                          className="text-left hover:underline"
                        >
                          <span className="font-mono text-xs font-semibold text-primary block">
                            {orderId}
                          </span>
                          <span className="text-xs text-on-surface-variant">{serviceTitle}</span>
                        </button>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-xs font-semibold">
                        <span className={isDeliverable ? 'text-success' : 'text-on-surface-variant'}>
                          {isDeliverable ? 'Deliverable' : 'My Upload'}
                        </span>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-xs font-mono tabular-nums text-on-surface-variant">
                        {file.sizeLabel}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-xs text-on-surface-variant">
                        {file.uploadedAt}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-right">
                        <button
                          type="button"
                          onClick={() => void downloadOrderFile(orderId, file)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Download</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}
      </div>
    </PortalLayout>
  );
}
