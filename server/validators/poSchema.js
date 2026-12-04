import { z } from 'zod';

const optionalTrimmedString = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined) return '';
    return String(val).trim();
  });

export const poItemInputSchema = z.object({
  rowNumber: z.coerce.number().int().positive().optional(),
  rowNo: z.coerce.number().int().positive().optional(),
  skuProduk: optionalTrimmedString.optional(),
  kodeSku: optionalTrimmedString.optional(),
  sku: optionalTrimmedString.optional(),
  qty: z.coerce.number().finite().positive('Qty item PO harus lebih dari 0').optional(),
  basePrice: z.union([z.string(), z.number(), z.null(), z.undefined()]).optional(),
  tanggalKadaluarsa: optionalTrimmedString.optional(),
  expiredDate: optionalTrimmedString.optional()
}).passthrough();

export const poTemplatePayloadSchema = z.object({
  id: optionalTrimmedString.optional(),
  poId: optionalTrimmedString.optional(),
  nomorPoAsn: optionalTrimmedString.optional(),
  nomorPo: optionalTrimmedString.optional(),
  nomorAsn: optionalTrimmedString.optional(),
  nomorIn: optionalTrimmedString.optional(),
  namaPtSupplier: optionalTrimmedString.optional(),
  namaSupplier: optionalTrimmedString.optional(),
  namaBrand: optionalTrimmedString.optional(),
  scheduleId: optionalTrimmedString.optional(),
  schedule_id: optionalTrimmedString.optional(),
  warehouse: optionalTrimmedString.optional(),
  catatan: optionalTrimmedString.optional(),
  items: z.union([
    z.array(poItemInputSchema),
    z.record(z.string(), poItemInputSchema)
  ])
}).passthrough().superRefine((val, ctx) => {
  const nomorPoAsn = val.nomorPoAsn || val.nomorPo || val.nomorAsn || val.nomorIn;
  const namaPtSupplier = val.namaPtSupplier || val.namaSupplier;
  const namaBrand = val.namaBrand;

  if (!nomorPoAsn || !namaPtSupplier || !namaBrand) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Nomor PO/ASN, Nama PT Supplier, dan Nama Brand wajib diisi',
      path: ['nomorPoAsn']
    });
  }

  const rawItems = Array.isArray(val.items)
    ? val.items.filter(Boolean)
    : Object.values(val.items || {}).filter(Boolean);

  if (rawItems.length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Daftar item SKU PO tidak boleh kosong',
      path: ['items']
    });
  }
});

/**
 * Memvalidasi payload PO Template dengan Zod sekaligus memverifikasi setiap item terhadap Master SKU.
 */
export function validatePoTemplatePayload(rawBody) {
  const parsed = poTemplatePayloadSchema.safeParse(rawBody || {});
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      message: firstIssue?.message || 'Payload Template PO tidak valid',
      zodIssues: parsed.error.issues.map((iss) => ({
        path: iss.path.join('.'),
        message: iss.message
      }))
    };
  }

  const po = parsed.data;
  const rawItems = Array.isArray(po.items)
    ? po.items.filter(Boolean)
    : Object.values(po.items || {}).filter(Boolean);

  return {
    ok: true,
    po,
    rawItems
  };
}

/**
 * Validasi item PO terhadap peta Master SKU dari tabel master_sku.
 */
export function resolvePoItemsWithMasterSku(rawItems, skuMap) {
  const missingSkus = [];
  const resolvedItems = [];

  rawItems.forEach((it, idx) => {
    const rowNumber = it.rowNumber || it.rowNo || (idx + 1);
    const skuCode = String(it.skuProduk || it.kodeSku || it.sku || '').trim().toUpperCase();

    if (!skuCode) {
      missingSkus.push({
        rowNumber,
        skuProduk: '(KOSONG)',
        reason: 'Kolom SKU Produk kosong pada baris ini'
      });
      return;
    }

    const matched = skuMap.get(skuCode);
    const masterDesc = matched ? String(matched.sku_deskripsi || '').trim() : '';
    if (!matched || !masterDesc) {
      missingSkus.push({
        rowNumber,
        skuProduk: skuCode,
        reason: !matched
          ? 'SKU Produk belum terdaftar di Master SKU'
          : 'SKU Deskripsi masih kosong di Master SKU'
      });
      return;
    }

    const parsedQty = Math.max(0, Math.round(Number(it.qty) || 0));
    const expRaw = it.tanggalKadaluarsa || it.expiredDate || '';
    resolvedItems.push({
      rowNumber,
      skuProduk: matched.kode_sku || skuCode,
      skuDeskripsi: masterDesc.slice(0, 255),
      skuVarian: matched.sku_varian ? String(matched.sku_varian).trim().slice(0, 100) : null,
      qty: parsedQty > 0 ? parsedQty : 1,
      basePrice: (it.basePrice !== undefined && it.basePrice !== null && String(it.basePrice).trim() !== '')
        ? String(it.basePrice).trim().slice(0, 64)
        : null,
      tanggalKadaluarsa: expRaw ? String(expRaw).trim().slice(0, 32) : null
    });
  });

  return { missingSkus, resolvedItems };
}
