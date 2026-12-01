'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, FileText as LucideFileText } from 'lucide-react';
import type { ComponentProps } from 'react';
import { PortalShell } from '@/app/components/PortalShell';

type Bill = {
  id: string;
  amount: number;
  dueDate: string;
  status: string;
  paymentMethod?: string | null;
  referenceNumber?: string | null;
  billingPeriod: string;
  paymentDate?: string | null;
  postingDate?: string | null;
};

function FileText({ pesoColor = 'amber', ...props }: ComponentProps<typeof LucideFileText> & { pesoColor?: 'amber' | 'emerald' }) {
  return (
    <span className="relative inline-block text-[#2447b6]">
      <LucideFileText {...props} />
      <span className={`absolute -bottom-1 -right-1 text-[11px] font-extrabold leading-none ${pesoColor === 'emerald' ? 'text-emerald-600' : 'text-amber-500'}`}>₱</span>
    </span>
  );
}

const historyOptions = ['Last 3 months', 'Last 6 months', 'Last 12 months'];
const historyRangeMonths: Record<string, number> = {
  'Last 3 months': 3,
  'Last 6 months': 6,
  'Last 12 months': 12,
};

function formatBillingCycleParts(billingPeriod: string) {
  const [year, month] = billingPeriod.split('-').map(Number);
  const start = new Date(year, month - 1, 10);
  const end = new Date(year, month, 9);
  return {
    start: start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    end: end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
  };
}

function formatBillingCycle(billingPeriod: string) {
  const cycle = formatBillingCycleParts(billingPeriod);
  return `${cycle.start} to ${cycle.end}`;
}

export default function TransactionsPage() {
  const [activeTab, setActiveTab] = useState<'Pending' | 'History'>('Pending');
  const [bills, setBills] = useState<Bill[]>([]);
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [subscriberName, setSubscriberName] = useState('Subscriber');
  const [subscriberId, setSubscriberId] = useState('');
  const [subscriberAddress, setSubscriberAddress] = useState('');
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [isDownloadingOr, setIsDownloadingOr] = useState(false);
  const [historyRange, setHistoryRange] = useState('Last 3 months');
  const [isHistoryMenuOpen, setIsHistoryMenuOpen] = useState(false);

  useEffect(() => {
    fetch('/api/account')
      .then((response) => response.json())
      .then((result) => {
        if (result.data?.name) setSubscriberName(result.data.name);
        if (result.data?.id) setSubscriberId(result.data.id);
        if (result.data?.address) setSubscriberAddress(result.data.address);
      })
      .catch(() => undefined);

    fetch('/api/bills')
      .then((response) => response.json())
      .then((result) => {
        if (Array.isArray(result.data)) {
          setBills(result.data);
          const selectedId = new URLSearchParams(window.location.search).get('bill');
          const requestedBill = result.data.find((bill: Bill) => bill.id === selectedId);
          if (requestedBill) setSelectedBill(requestedBill);
        }
      })
      .catch(() => undefined);
  }, []);

  function wrapCanvasLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
    const words = text.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines.length ? lines : [''];
  }

  function downloadOfficialReceipt() {
    if (!selectedBill || isDownloadingOr) return;
    setIsDownloadingOr(true);
    try {
      const width = 880;
      const padX = 72;
      const innerWidth = width - padX * 2;
      const formattedAmount = selectedBill.amount.toLocaleString('en-PH', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      const vatSales = (selectedBill.amount / 1.12).toLocaleString('en-PH', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      const vatAmount = (selectedBill.amount - selectedBill.amount / 1.12).toLocaleString('en-PH', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      const receiptDate = new Date(selectedBill.paymentDate || selectedBill.dueDate)
        .toISOString()
        .slice(0, 19)
        .replace('T', ' ');
      const paymentLabel =
        selectedBill.paymentMethod === 'GCash'
          ? 'G CASH'
          : (selectedBill.paymentMethod || 'ONLINE PAYMENT').toUpperCase();
      const receiptNumber = selectedBill.referenceNumber || selectedBill.id;

      const measureCanvas = document.createElement('canvas');
      const mCtx = measureCanvas.getContext('2d');
      if (!mCtx) return;
      mCtx.font = '22px "Courier New", Courier, monospace';
      const addressLines = wrapCanvasLines(
        mCtx,
        `Address: ${(subscriberAddress || 'Sibagat, Agusan del Sur').toUpperCase()}`,
        innerWidth,
      );

      const height = 1440 + Math.max(0, addressLines.length - 1) * 32;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // White thermal receipt paper with subtle border
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, width - 2, height - 2);

      const drawText = (
        text: string,
        x: number,
        y: number,
        options?: { align?: CanvasTextAlign; font?: string; color?: string },
      ) => {
        ctx.font = options?.font || '22px "Courier New", Courier, monospace';
        ctx.fillStyle = options?.color || '#0f172a';
        ctx.textAlign = options?.align || 'left';
        ctx.fillText(text, x, y);
      };

      const drawRule = (y: number, color = '#0f172a', lineWidth = 2) => {
        ctx.beginPath();
        ctx.moveTo(padX, y);
        ctx.lineTo(width - padX, y);
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      };

      let y = 76;
      const centerX = width / 2;

      drawText('Sky-Tech Communications, Inc.', centerX, y, {
        align: 'center',
        font: 'bold 26px "Courier New", Courier, monospace',
      });
      y += 32;
      drawText('Telecommunications', centerX, y, { align: 'center' });
      y += 42;
      drawText('MAIN ST., POBLACION, SIBAGAT', centerX, y, { align: 'center' });
      y += 30;
      drawText('AGUSAN DEL SUR 8503', centerX, y, { align: 'center' });
      y += 38;
      drawText('VAT REG.TIN 000-360-916-00184', centerX, y, { align: 'center' });
      y += 52;
      drawText('OFFICIAL RECEIPT', centerX, y, {
        align: 'center',
        font: 'bold 26px "Courier New", Courier, monospace',
      });

      y += 66;
      drawText(`Customer's Name: ${subscriberName.toUpperCase()}`, padX, y);
      y += 34;
      for (const line of addressLines) {
        drawText(line, padX, y);
        y += 32;
      }
      y += 8;
      drawText(`Account No. ${subscriberId || 'Not available'}`, padX, y);

      y += 46;
      drawText('Transaction', padX, y);
      drawText('Amount', width - padX, y, { align: 'right' });
      y += 12;
      drawRule(y);

      y += 34;
      drawText('SKYTECH-BILLPAY-VAT', padX, y);
      drawText(formattedAmount, width - padX, y, { align: 'right' });
      y += 18;
      drawRule(y);

      y += 34;
      drawText('Sub Total:', padX, y);
      drawText(formattedAmount, width - padX, y, { align: 'right' });

      y += 36;
      drawText('Less:', padX, y);
      y += 30;
      drawText('Discount', padX + 28, y);
      drawText('0.00', width - padX, y, { align: 'right' });
      y += 30;
      drawText('Discount (VAT)', padX + 28, y);
      drawText('0.00', width - padX, y, { align: 'right' });

      y += 22;
      drawRule(y, '#cbd5e1', 1.5);
      y += 34;
      drawText('Total:', padX, y, { font: 'bold 23px "Courier New", Courier, monospace' });
      drawText(formattedAmount, width - padX, y, {
        align: 'right',
        font: 'bold 23px "Courier New", Courier, monospace',
      });

      y += 38;
      drawText('Paid by:', padX, y);
      y += 32;
      drawText(`${paymentLabel}     PHP`, padX, y);
      drawText(formattedAmount, width - padX, y, { align: 'right' });
      y += 12;
      drawRule(y);

      y += 34;
      drawText('Paid Total:', padX, y);
      drawText(formattedAmount, width - padX, y, { align: 'right' });
      y += 32;
      drawText('Change:', padX, y);
      drawText('0.00', width - padX, y, { align: 'right' });

      y += 44;
      drawText('************************************', centerX, y, { align: 'center' });

      y += 36;
      drawText('Tax Breakdown:', padX, y);
      drawText('Tax Amt', centerX + 20, y, { align: 'center' });
      drawText('Total', width - padX, y, { align: 'right' });

      y += 32;
      drawText('VAT SALES', padX, y);
      drawText('12% VAT', centerX + 20, y, { align: 'center' });

      y += 32;
      drawText(vatSales, padX + 18, y);
      drawText(vatAmount, centerX + 20, y, { align: 'center' });
      drawText(formattedAmount, width - padX, y, { align: 'right' });
      y += 12;
      drawRule(y);

      y += 34;
      drawText('Total:', padX, y);
      drawText(formattedAmount, width - padX, y, { align: 'right' });

      y += 44;
      drawText('************************************', centerX, y, { align: 'center' });
      y += 28;
      drawText('************************************', centerX, y, { align: 'center' });

      y += 38;
      drawText('THIS DOCUMENT IS NOT VALID', centerX, y, { align: 'center' });
      y += 30;
      drawText('FOR CLAIM OF INPUT TAX.', centerX, y, { align: 'center' });
      y += 38;
      drawText('Thank you!', centerX, y, { align: 'center' });

      y += 36;
      drawText('************************************', centerX, y, { align: 'center' });

      y += 36;
      drawText('Cashier:  SKYTECH-SYS', padX, y);
      y += 32;
      drawText(`Date:     ${receiptDate}`, padX, y);
      y += 32;
      drawText(`Receipt #: ${receiptNumber}`, padX, y);

      y += 42;
      drawRule(y);
      y += 36;
      drawText('X', padX, y);

      y += 28;
      drawRule(y);
      y += 34;
      drawText('Sky-Tech Home Fiber', padX, y);
      y += 30;
      drawText('Main St., Poblacion, Sibagat, Agusan del Sur', padX, y);
      y += 30;
      drawText('TIN: 000-360-916-00184', padX, y);

      canvas.toBlob((blob) => {
        if (!blob) {
          setIsDownloadingOr(false);
          return;
        }
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `SkyTech-OR-${String(receiptNumber).replace(/[^a-zA-Z0-9_-]/g, '')}.png`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        setIsDownloadingOr(false);
      }, 'image/png');
    } catch {
      setIsDownloadingOr(false);
    }
  }

  const pending = bills.find((bill) => bill.status !== 'Paid');
  const allPaidHistory = bills
    .filter((bill) => bill.status === 'Paid')
    .sort((a, b) => new Date(b.dueDate).getTime() - new Date(a.dueDate).getTime());

  const visibleHistoryCount = historyRangeMonths[historyRange];

  const history = allPaidHistory
    .filter((bill) => {
      const billDate = new Date(bill.dueDate);
      const cutoff = new Date();
      cutoff.setMonth(cutoff.getMonth() - visibleHistoryCount);
      return billDate >= cutoff;
    })
    .slice(0, visibleHistoryCount);

  const hasVisibleHistory = history.length > 0;

  if (selectedBill) {
    if (selectedBill.status === 'Paid') {
      const paymentDate = new Date(selectedBill.paymentDate || selectedBill.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      const postingDate = new Date(selectedBill.postingDate || selectedBill.paymentDate || selectedBill.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      return (
        <PortalShell role="subscriber">
          <div className="flex h-[calc(100svh-4rem)] flex-col overflow-hidden bg-white">
            <header className="flex shrink-0 items-center gap-4 border-b border-slate-200 bg-[#f4f9fd] px-5 py-4 text-[#172b4d] sm:px-8 lg:px-10">
              <button type="button" onClick={() => setSelectedBill(null)} aria-label="Back to transactions" className="text-3xl leading-none">
                <ArrowLeft size={28} />
              </button>
              <h1 className="text-lg font-semibold uppercase tracking-[0.2em]">History</h1>
            </header>
            <main className="scrollbar-hidden min-h-0 flex-1 overflow-y-auto">
              <section className="border-b border-slate-100 bg-[#f4f9fd] px-8 py-5 sm:px-12">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <FileText size={38} pesoColor="emerald" />
                    <h2 className="text-xl font-bold text-[#2447b6]">Amount paid</h2>
                  </div>
                  <p className="text-xl font-bold text-[#2447b6]">₱{selectedBill.amount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</p>
                </div>
              </section>
              <section className="px-8 py-6 sm:px-12">
                <div className="divide-y divide-slate-200">
                  <div className="flex items-center justify-between gap-6 py-4 first:pt-0">
                    <p className="text-base text-slate-500">Account</p>
                    <p className="text-right text-base font-bold text-[#172b4d]">{subscriberName}{subscriberId ? <><br />{subscriberId}</> : null}</p>
                  </div>
                  <div className="flex items-center justify-between gap-6 py-4">
                    <p className="text-base text-slate-500">Payment channel</p>
                    <p className="text-right text-base font-bold text-[#172b4d]">{selectedBill.paymentMethod || 'Online payment'}</p>
                  </div>
                  <div className="flex items-center justify-between gap-6 py-4">
                    <p className="text-base text-slate-500">Payment date</p>
                    <p className="text-right text-base font-bold text-[#172b4d]">{paymentDate}</p>
                  </div>
                  <div className="flex items-center justify-between gap-6 py-4">
                    <p className="text-base text-slate-500">Posting date</p>
                    <p className="text-right text-base font-bold text-[#172b4d]">{postingDate}</p>
                  </div>
                  <div className="flex items-center justify-between gap-6 py-4">
                    <p className="text-base text-slate-500">OR number</p>
                    <p className="max-w-[60%] text-right text-base font-bold text-[#172b4d]">{selectedBill.referenceNumber || 'Not available'}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsReceiptOpen(true)}
                  className="mt-10 w-full rounded-md border-2 border-[#2f68e6] px-4 py-3 text-lg font-bold text-[#2f68e6] transition hover:bg-[#edf4ff]"
                >
                  View OR
                </button>
              </section>
            </main>
          </div>
          {isReceiptOpen ? (
            <div className="fixed inset-0 z-50 flex flex-col bg-[#f4f9fd]">
              <button
                type="button"
                onClick={() => setIsReceiptOpen(false)}
                aria-label="Close official receipt"
                className="absolute right-5 top-4 z-10 rounded-lg p-1.5 text-3xl font-light leading-none text-[#244b80] transition-colors hover:bg-slate-200/60"
              >
                ×
              </button>
              <div className="scrollbar-hidden flex-1 overflow-y-auto px-5 pb-28 pt-16">
                {(() => {
                  const formattedAmount = selectedBill.amount.toLocaleString('en-PH', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  });
                  const vatSales = (selectedBill.amount / 1.12).toLocaleString('en-PH', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  });
                  const vatAmount = (selectedBill.amount - selectedBill.amount / 1.12).toLocaleString('en-PH', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  });
                  const receiptDate = new Date(selectedBill.paymentDate || selectedBill.dueDate)
                    .toISOString()
                    .slice(0, 19)
                    .replace('T', ' ');
                  const paymentLabel =
                    selectedBill.paymentMethod === 'GCash'
                      ? 'G CASH'
                      : (selectedBill.paymentMethod || 'ONLINE PAYMENT').toUpperCase();

                  return (
                    <article className="mx-auto max-w-[440px] select-none bg-white px-7 py-9 font-mono text-[12px] leading-[1.65] text-slate-900 shadow-[0_8px_30px_rgba(15,23,42,0.08)] sm:px-9">
                      <div className="text-center">
                        <p className="text-[13px] font-semibold">Sky-Tech Communications, Inc.</p>
                        <p className="text-[11px]">Telecommunications</p>
                        <p className="mt-3 text-[11px] uppercase">
                          Main St., Poblacion, Sibagat
                          <br />
                          Agusan del Sur 8503
                        </p>
                        <p className="mt-2 text-[11px]">VAT REG.TIN 000-360-916-00184</p>
                        <p className="mt-4 text-[13px] font-semibold tracking-widest">OFFICIAL RECEIPT</p>
                      </div>

                      <div className="mt-7 space-y-1 text-[11.5px]">
                        <p>Customer&apos;s Name: {subscriberName.toUpperCase()}</p>
                        <p className="leading-snug">
                          Address: {(subscriberAddress || 'Sibagat, Agusan del Sur').toUpperCase()}
                        </p>
                        <p className="pt-1">Account No. {subscriberId || 'Not available'}</p>
                      </div>

                      <div className="mt-4 text-[11.5px]">
                        <div className="flex justify-between border-b border-slate-900 pb-1">
                          <span>Transaction</span>
                          <span>Amount</span>
                        </div>
                        <div className="flex justify-between py-1.5">
                          <span>SKYTECH-BILLPAY-VAT</span>
                          <span>{formattedAmount}</span>
                        </div>
                        <div className="flex justify-between border-t border-slate-900 pt-1.5">
                          <span>Sub Total:</span>
                          <span>{formattedAmount}</span>
                        </div>
                        <div className="mt-2 space-y-0.5">
                          <p>Less:</p>
                          <div className="flex justify-between pl-3">
                            <span>Discount</span>
                            <span>0.00</span>
                          </div>
                          <div className="flex justify-between pl-3">
                            <span>Discount (VAT)</span>
                            <span>0.00</span>
                          </div>
                        </div>

                        <div className="mt-3 flex justify-between border-t border-slate-200 pt-2 font-semibold">
                          <span>Total:</span>
                          <span>{formattedAmount}</span>
                        </div>

                        <div className="mt-2 space-y-0.5">
                          <p>Paid by:</p>
                          <div className="flex justify-between border-b border-slate-900 pb-1">
                            <span>
                              {paymentLabel} &nbsp;&nbsp; PHP
                            </span>
                            <span>{formattedAmount}</span>
                          </div>
                          <div className="flex justify-between pt-1">
                            <span>Paid Total:</span>
                            <span>{formattedAmount}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Change:</span>
                            <span>0.00</span>
                          </div>
                        </div>

                        <p className="mt-3 overflow-hidden whitespace-nowrap text-center tracking-widest">
                          ************************************
                        </p>

                        <div className="mt-1">
                          <div className="grid grid-cols-3 text-[11px]">
                            <span>Tax Breakdown:</span>
                            <span className="text-center">Tax Amt</span>
                            <span className="text-right">Total</span>
                          </div>
                          <div className="mt-1 grid grid-cols-3 text-[11px]">
                            <span>VAT SALES</span>
                            <span className="text-center">12% VAT</span>
                            <span />
                          </div>
                          <div className="grid grid-cols-3 border-b border-slate-900 pb-1 text-[11px]">
                            <span className="pl-2">{vatSales}</span>
                            <span className="text-center">{vatAmount}</span>
                            <span className="text-right">{formattedAmount}</span>
                          </div>
                          <div className="flex justify-between pt-1">
                            <span>Total:</span>
                            <span>{formattedAmount}</span>
                          </div>
                        </div>

                        <p className="mt-3 overflow-hidden whitespace-nowrap text-center tracking-widest">
                          ************************************
                          <br />
                          ************************************
                        </p>

                        <div className="mt-2 text-center text-[11px]">
                          <p>THIS DOCUMENT IS NOT VALID</p>
                          <p>FOR CLAIM OF INPUT TAX.</p>
                          <p className="mt-2">Thank you!</p>
                        </div>

                        <p className="mt-2 overflow-hidden whitespace-nowrap text-center tracking-widest">
                          ************************************
                        </p>

                        <div className="mt-2 space-y-1 text-[11px]">
                          <p>Cashier: &nbsp; SKYTECH-SYS</p>
                          <p>Date: &nbsp;&nbsp;&nbsp;&nbsp; {receiptDate}</p>
                          <p>Receipt #: {selectedBill.referenceNumber || selectedBill.id}</p>
                        </div>

                        <div className="mt-6 border-t border-slate-900 pt-4">
                          <p className="text-[11px]">X</p>
                        </div>

                        <div className="mt-4 border-t border-slate-900 pt-3 text-[11px] leading-snug">
                          <p>Sky-Tech Home Fiber</p>
                          <p className="mt-1">Main St., Poblacion, Sibagat, Agusan del Sur</p>
                          <p className="mt-1">TIN: 000-360-916-00184</p>
                        </div>
                      </div>
                    </article>
                  );
                })()}
              </div>
              <div className="fixed inset-x-0 bottom-0 bg-gradient-to-t from-[#f4f9fd] via-[#f4f9fd] to-transparent px-5 pb-5 pt-4">
                <button
                  type="button"
                  disabled={isDownloadingOr}
                  onClick={downloadOfficialReceipt}
                  className="mx-auto block w-full max-w-[440px] rounded-xl bg-[#2166f3] px-4 py-3.5 text-base font-bold text-white shadow-lg transition hover:bg-[#1d57d6] disabled:opacity-60"
                >
                  {isDownloadingOr ? 'Downloading OR...' : 'Download OR'}
                </button>
              </div>
            </div>
          ) : null}
        </PortalShell>
      );
    }

    return (
      <PortalShell role="subscriber">
        <div className="flex h-[calc(100svh-4rem)] flex-col overflow-hidden bg-[#eef4fb]">
          <header className="flex shrink-0 items-center gap-3 bg-[#2447b6] px-5 py-5 text-white sm:px-8 lg:px-10">
            <button type="button" onClick={() => setSelectedBill(null)} aria-label="Back to transactions" className="rounded-full bg-white/15 p-2">
              <ArrowLeft size={20} />
            </button>
            <h1 className="text-xl font-bold">Bill Details</h1>
          </header>
          <main className="scrollbar-hidden min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8 lg:px-10">
            <section className="mx-auto max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-6 py-6 sm:px-8">
                <h2 className="text-2xl font-bold text-[#2447b6]">{subscriberName}</h2>
                <p className="mt-1 text-base font-semibold text-slate-500">{formatBillingCycle(selectedBill.billingPeriod)}</p>
              </div>
              <div className="px-6 py-7 text-center sm:px-8">
                <p className="text-base font-semibold text-slate-500">Total amount to pay</p>
                <p className="mt-2 text-4xl font-bold text-[#2447b6]">₱{selectedBill.amount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</p>
                <Link href="/subscriber/pay-bills" className="mt-6 block rounded-xl bg-[#2f68e6] px-5 py-3 text-base font-bold text-white transition hover:bg-[#2258d1]">
                  Pay Now
                </Link>
              </div>
            </section>
          </main>
        </div>
      </PortalShell>
    );
  }

  return (
    <PortalShell role="subscriber">
      <div className="flex h-[calc(100svh-4rem)] flex-col overflow-hidden bg-[#f7f9fc]">
        <header className="flex shrink-0 items-center gap-3 bg-[#2447b6] px-5 py-6 text-white sm:px-8 lg:px-10">
          <Link href="/subscriber/my-account" aria-label="Back to home" className="rounded-full bg-white/15 p-2">
            <ArrowLeft size={20} />
          </Link>
          <h1 className="text-2xl font-bold">My Transactions</h1>
        </header>

        <div className="shrink-0 border-b border-slate-200 bg-white px-5 sm:px-8 lg:px-10">
          <div className="flex gap-8">
            <button
              type="button"
              onClick={() => setActiveTab('Pending')}
              className={`border-b-2 px-0 py-5 text-sm font-semibold ${activeTab === 'Pending' ? 'border-[#2f68e6] text-[#2f68e6]' : 'border-transparent text-slate-400'}`}
            >
              Pending
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('History')}
              className={`border-b-2 px-0 py-5 text-sm font-semibold ${activeTab === 'History' ? 'border-[#2f68e6] text-[#2f68e6]' : 'border-transparent text-slate-400'}`}
            >
              History
            </button>
          </div>
        </div>

        <main className="scrollbar-hidden min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-8 lg:px-10">
          {activeTab === 'Pending' ? (
            pending ? (
              <button type="button" onClick={() => setSelectedBill(pending)} className="block w-full rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-[#2f68e6] hover:shadow-md">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <FileText size={35} className="text-[#2447b6]" />
                    <div>
                      <p className="text-xs text-slate-400">Amount to Pay</p>
                      <p className="mt-1 text-2xl font-bold text-[#2447b6]">₱{pending.amount.toLocaleString()}.00</p>
                    </div>
                  </div>
                  <div className="text-left text-xs leading-4 text-slate-400 sm:text-right sm:text-sm sm:leading-5">
                    <p className="sm:hidden">{formatBillingCycleParts(pending.billingPeriod).start} to</p>
                    <p className="sm:hidden">{formatBillingCycleParts(pending.billingPeriod).end}</p>
                    <p className="hidden sm:block">{formatBillingCycle(pending.billingPeriod)}</p>
                  </div>
                </div>
              </button>
            ) : (
              <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500">No pending bills.</p>
            )
          ) : (
            <div className="space-y-5">
              <div className="space-y-3">
                <p className="text-base text-slate-500">Showing transactions for the</p>

                <div className="relative">
                  <button
                    type="button"
                    aria-expanded={isHistoryMenuOpen}
                    onClick={() => setIsHistoryMenuOpen((current) => !current)}
                    className="relative z-10 flex w-full items-center justify-between rounded-[14px] border-2 border-[#2f68e6] bg-white px-4 py-4 text-left shadow-sm transition focus:outline-none focus:ring-2 focus:ring-[#2f68e6]/30"
                  >
                    <span className="flex items-center gap-3">
                      <span className="flex items-center justify-center text-[#2f68e6]">
                        <CalendarDays size={24} />
                      </span>
                      <span className="text-[19px] font-semibold text-[#2447b6]">{historyRange}</span>
                    </span>

                    <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#edf4ff] text-[#2f68e6]">
                      <svg
                        viewBox="0 0 20 20"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        className={`h-5 w-5 transition-transform ${isHistoryMenuOpen ? 'rotate-180' : ''}`}
                      >
                        <path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                  </button>

                  {isHistoryMenuOpen ? (
                    <div className="absolute left-0 right-0 top-[calc(100%-4px)] z-30 overflow-hidden rounded-[14px] border-2 border-[#2f68e6] bg-white shadow-[0_12px_24px_rgba(36,71,182,0.12)]">
                      {historyOptions.map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => {
                            setHistoryRange(option);
                            setIsHistoryMenuOpen(false);
                          }}
                          className={`block w-full px-5 py-4 text-left text-lg font-semibold transition ${option === historyRange ? 'bg-[#edf4ff] text-[#2447b6]' : 'text-[#2447b6] hover:bg-sky-50'}`}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>

              {history.length ? (
                <div className="mt-2 space-y-5">
                  {history.map((bill) => (
                    <button type="button" key={bill.id} onClick={() => setSelectedBill(bill)} className="block w-full rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-[#2f68e6] hover:shadow-md">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <FileText size={36} className="text-[#2447b6]" pesoColor="emerald" />
                          <div>
                            <p className="text-xs text-slate-400">Amount paid</p>
                            <p className="mt-1 text-2xl font-bold leading-none text-[#2447b6]">₱{bill.amount.toLocaleString()}.00</p>
                          </div>
                        </div>
                        <div className="text-left text-xs leading-4 text-slate-400 sm:text-right sm:text-sm sm:leading-5">
                          <p className="sm:hidden">{formatBillingCycleParts(bill.billingPeriod).start} to</p>
                          <p className="sm:hidden">{formatBillingCycleParts(bill.billingPeriod).end}</p>
                          <p className="hidden sm:block">{formatBillingCycle(bill.billingPeriod)}</p>
                        </div>
                      </div>
                    </button>
                  ))}

                  {hasVisibleHistory ? (
                    <div className="flex flex-col items-center justify-center gap-3 px-2 py-8 text-center">
                      <p className="text-[22px] font-bold text-[#2447b6] sm:text-[30px]">&ldquo;You&apos;ve reached the end!&rdquo;</p>
                      <p className="text-sm text-slate-500 sm:text-lg">We clear bill statements that are older than 12 months.</p>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="mt-8 flex min-h-[360px] flex-col items-center justify-center gap-5 text-center">
                  <div className="flex h-24 w-24 items-center justify-center rounded-[18px] bg-[#dfeaf7] text-[#9bb7d8] opacity-90">
                    <CalendarDays size={42} />
                  </div>
                  <p className="text-3xl font-bold text-[#2447b6]">No transactions yet.</p>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </PortalShell>
  );
}
