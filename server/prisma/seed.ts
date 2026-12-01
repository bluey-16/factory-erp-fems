/**
 * Seed data script for B2 master data entities.
 * Run with: npx ts-node --project prisma/tsconfig.json prisma/seed.ts
 * 
 * NOTE: This seed data is for development only. Production should use
 * proper migration scripts or seed through the API.
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('=== B2 Master Data Seed Starting ===');

  // Ensure company exists (id: '1')
  const company = await prisma.company.upsert({
    where: { id: '1' },
    update: {},
    create: {
      code: 'FACTORY-001',
      name: 'Factory ERP Dev Company',
    },
  });
  console.log(`Company: ${company.code} (${company.id})`);

  // ──────────────────────────────────────────────────────────────
  // UnitOfMeasure (UoM)
  // ──────────────────────────────────────────────────────────────
  console.log('\n--- Seed UnitOfMeasure ---');

  const uoms = await Promise.all([
    prisma.unitOfMeasure.create({
      data: {
        companyId: '1',
        code: 'PCS',
        name: 'Piece',
        family: 'count',
        isBase: true,
        active: true,
      },
    }),
    prisma.unitOfMeasure.create({
      data: {
        companyId: '1',
        code: 'KG',
        name: 'Kilogram',
        family: 'weight',
        isBase: false,
        active: true,
      },
    }),
    prisma.unitOfMeasure.create({
      data: {
        companyId: '1',
        code: 'L',
        name: 'Liter',
        family: 'volume',
        isBase: false,
        active: true,
      },
    }),
    prisma.unitOfMeasure.create({
      data: {
        companyId: '1',
        code: 'M',
        name: 'Meter',
        family: 'length',
        isBase: false,
        active: true,
      },
    }),
    prisma.unitOfMeasure.create({
      data: {
        companyId: '1',
        code: 'CASE',
        name: 'Case',
        family: 'pack',
        isBase: false,
        active: true,
      },
    }),
  ]);

  uoms.forEach((u) => console.log(`  UoM: ${u.code} - ${u.name}`));

  // ──────────────────────────────────────────────────────────────
  // UnitConversion
  // ──────────────────────────────────────────────────────────────
  console.log('\n--- Seed UnitConversion ---');

  await Promise.all([
    // 1 KG = 1000 g, but since we don't have grams UoM, use density-dependent
    prisma.unitConversion.create({
      data: {
        companyId: '1',
        fromUomId: uoms[1].id,      // KG
        toUomId: uoms[0].id,        // PCS
        factor: 1,
        isDensityDependent: true,
        densityValue: 1,
      },
    }),
    // 1 Liter = 1000 mL
    prisma.unitConversion.create({
      data: {
        companyId: '1',
        fromUomId: uoms[2].id,      // L
        toUomId: uoms[2].id,        // L (same)
        factor: 1,
      },
    }),
    // Case to pieces (1 case = 12 pieces)
    prisma.unitConversion.create({
      data: {
        companyId: '1',
        fromUomId: uoms[4].id,      // CASE
        toUomId: uoms[0].id,        // PCS
        factor: 12,
        isDensityDependent: false,
      },
    }),
  ]);

  console.log('  Unit conversions seeded');

  // ──────────────────────────────────────────────────────────────
  // Warehouse
  // ──────────────────────────────────────────────────────────────
  console.log('\n--- Seed Warehouse ---');

  const warehouses = await Promise.all([
    prisma.warehouse.create({
      data: {
        companyId: '1',
        code: 'WH-001',
        name: 'Main Warehouse',
        type: 'primary',
        status: 'active',
        totalCapacityM2: 500.0,
      },
    }),
    prisma.warehouse.create({
      data: {
        companyId: '1',
        code: 'WH-002',
        name: 'Secondary Warehouse',
        type: 'overflow',
        status: 'active',
        totalCapacityM2: 200.0,
      },
    }),
    prisma.warehouse.create({
      data: {
        companyId: '1',
        code: 'WH-003',
        name: 'Cold Storage',
        type: 'special',
        status: 'active',
        totalCapacityM2: 150.0,
      },
    }),
  ]);

  warehouses.forEach((w) => console.log(`  Warehouse: ${w.code} - ${w.name}`));

  // ──────────────────────────────────────────────────────────────
  // Location
  // ──────────────────────────────────────────────────────────────
  console.log('\n--- Seed Location ---');

  const locations = await Promise.all([
    prisma.location.create({
      data: {
        companyId: '1',
        warehouseId: warehouses[0].id,
        code: 'LOC-001',
        name: 'Receiving Area',
        zone: 'Zone A',
        aisle: 'A1',
        status: 'active',
        maxWeightKg: 500.0,
      },
    }),
    prisma.location.create({
      data: {
        companyId: '1',
        warehouseId: warehouses[0].id,
        code: 'LOC-002',
        name: 'Packaging Section',
        zone: 'Zone A',
        aisle: 'A2',
        status: 'active',
        maxWeightKg: 250.0,
      },
    }),
    prisma.location.create({
      data: {
        companyId: '1',
        warehouseId: warehouses[0].id,
        code: 'LOC-003',
        name: 'Finished Goods',
        zone: 'Zone B',
        aisle: 'B1',
        status: 'active',
        maxWeightKg: 1000.0,
      },
    }),
    prisma.location.create({
      data: {
        companyId: '1',
        warehouseId: warehouses[1].id,
        code: 'LOC-101',
        name: 'Overflow Area',
        zone: 'Zone C',
        aisle: 'C1',
        status: 'active',
        maxWeightKg: 300.0,
      },
    }),
    prisma.location.create({
      data: {
        companyId: '1',
        warehouseId: warehouses[2].id,
        code: 'LOC-201',
        name: 'Cold Storage',
        zone: 'Zone D',
        aisle: 'D1',
        status: 'active',
        maxWeightKg: 200.0,
      },
    }),
  ]);

  locations.forEach((l) => console.log(`  Location: ${l.code} - ${l.name}`));

  // ──────────────────────────────────────────────────────────────
  // Supplier
  // ──────────────────────────────────────────────────────────────
  console.log('\n--- Seed Supplier ---');

  const suppliers = await Promise.all([
    prisma.supplier.create({
      data: {
        companyId: '1',
        code: 'SUP-001',
        name: 'Acme Chemicals',
        contactPerson: 'John Smith',
        email: 'john@acme-chem.com',
        phone: '+1-555-0101',
        address: '123 Chemical Ave, Industrial City',
        leadTimeDays: 14,
        rating: 5,
        status: 'approved',
        currency: 'USD',
      },
    }),
    prisma.supplier.create({
      data: {
        companyId: '1',
        code: 'SUP-002',
        name: 'Packaging Corp',
        contactPerson: 'Maria Garcia',
        email: 'maria@packagingcorp.com',
        phone: '+1-555-0102',
        address: '456 Packaging Blvd, Industrial City',
        leadTimeDays: 7,
        rating: 4,
        status: 'approved',
        currency: 'USD',
      },
    }),
    prisma.supplier.create({
      data: {
        companyId: '1',
        code: 'SUP-003',
        name: 'Steel Supplies Inc',
        contactPerson: 'Robert Johnson',
        email: 'robert@steelsupplies.com',
        phone: '+1-555-0103',
        address: '789 Steel Street, Industrial City',
        leadTimeDays: 21,
        rating: 3,
        status: 'pending',
        currency: 'EUR',
      },
    }),
  ]);

  suppliers.forEach((s) => console.log(`  Supplier: ${s.code} - ${s.name}`));

  // ──────────────────────────────────────────────────────────────
  // DocumentSequence
  // ──────────────────────────────────────────────────────────────
  console.log('\n--- Seed DocumentSequence ---');

  await Promise.all([
    prisma.documentSequence.create({
      data: {
        companyId: '1',
        documentType: 'INVOICE',
        prefix: 'INV',
        nextValue: 1000,
        digitLength: 6,
      },
    }),
    prisma.documentSequence.create({
      data: {
        companyId: '1',
        documentType: 'PO',
        prefix: 'PO',
        nextValue: 500,
        digitLength: 6,
      },
    }),
    prisma.documentSequence.create({
      data: {
        companyId: '1',
        documentType: 'RECEIPT',
        prefix: 'RCV',
        nextValue: 200,
        digitLength: 6,
      },
    }),
  ]);

  console.log('  Document sequences seeded');

  // ──────────────────────────────────────────────────────────────
  // CompanySettings
  // ──────────────────────────────────────────────────────────────
  console.log('\n--- Seed CompanySettings ---');

  await prisma.companySettings.create({
    data: {
      companyId: '1',
      timezone: 'UTC',
      defaultCurrencyId: 'USD',
      costingMethod: 'standard',
      numberingPeriodPolicy: 'calendar',
    },
  });

  console.log('  Company settings seeded');

  // ──────────────────────────────────────────────────────────────
  // FiscalPeriod
  // ──────────────────────────────────────────────────────────────
  console.log('\n--- Seed FiscalPeriod ---');

  const now = new Date();
  await Promise.all([
    prisma.fiscalPeriod.create({
      data: {
        companyId: '1',
        periodKey: 'FY2024-Q1',
        startDate: new Date(now.getFullYear(), 0, 1),
        endDate: new Date(now.getFullYear(), 2, 31), // March
        status: 'open',
      },
    }),
    prisma.fiscalPeriod.create({
      data: {
        companyId: '1',
        periodKey: 'FY2024-Q2',
        startDate: new Date(now.getFullYear(), 3, 1), // April
        endDate: new Date(now.getFullYear(), 5, 30),   // June
        status: 'open',
      },
    }),
  ]);

  console.log('  Fiscal periods seeded');

  // ──────────────────────────────────────────────────────────────
  // Item
  // ──────────────────────────────────────────────────────────────
  console.log('\n--- Seed Item ---');

  const uomPcS = uoms.find((u) => u.code === 'PCS')!;
  const uomKG = uoms.find((u) => u.code === 'KG')!;

  const items = await Promise.all([
    prisma.item.create({
      data: {
        companyId: '1',
        code: 'ITEM-001',
        name: 'Raw Material Steel',
        type: 'raw_material',
        description: 'Carbon steel rods for manufacturing',
        category: 'metals',
        baseUomId: uomPcS.id,
        secondaryUomId: uomKG.id,
        lifecycleStatus: 'active',
        reorderPoint: 100,
        safetyStock: 50,
        minOrderQty: 500,
        leadTimeDays: 14,
        shelfLifeDays: 365,
        batchTracking: 'serial',
        standardCost: 15.50,
        preferredSupplierId: suppliers[0].id,
        storageWarehouseId: warehouses[0].id,
        storageLocationId: locations[0].id,
        activeConcentration: 0.95,
        density: 7.85,
        specVersion: 'A',
      },
    }),
    prisma.item.create({
      data: {
        companyId: '1',
        code: 'ITEM-002',
        name: 'Plastic Packaging',
        type: 'packaging',
        description: 'HDPE bottles for liquids',
        category: 'packaging',
        baseUomId: uomPcS.id,
        secondaryUomId: null,
        lifecycleStatus: 'active',
        reorderPoint: 200,
        safetyStock: 100,
        minOrderQty: 1000,
        leadTimeDays: 7,
        shelfLifeDays: null,
        batchTracking: 'none',
        standardCost: 2.25,
        preferredSupplierId: suppliers[1].id,
        storageWarehouseId: warehouses[0].id,
        storageLocationId: locations[1].id,
        activeConcentration: 1.0,
        density: 0.95,
        specVersion: 'B',
      },
    }),
    prisma.item.create({
      data: {
        companyId: '1',
        code: 'ITEM-003',
        name: 'Finished Product A',
        type: 'finished_good',
        description: 'Final assembled product A',
        category: 'finished',
        baseUomId: uomPcS.id,
        secondaryUomId: null,
        lifecycleStatus: 'active',
        reorderPoint: 50,
        safetyStock: 25,
        minOrderQty: 200,
        leadTimeDays: 21,
        shelfLifeDays: 730,
        batchTracking: 'lot',
        standardCost: 45.00,
        preferredSupplierId: suppliers[0].id,
        storageWarehouseId: warehouses[0].id,
        storageLocationId: locations[2].id,
        activeConcentration: 0.98,
        density: 1.2,
        specVersion: '1.0',
      },
    }),
    prisma.item.create({
      data: {
        companyId: '1',
        code: 'ITEM-004',
        name: 'Consumable Tape',
        type: 'consumable',
        description: 'Packaging tape, 50mm x 66m',
        category: 'consumables',
        baseUomId: uomPcS.id,
        secondaryUomId: null,
        lifecycleStatus: 'active',
        reorderPoint: 500,
        safetyStock: 200,
        minOrderQty: 1000,
        leadTimeDays: 3,
        shelfLifeDays: null,
        batchTracking: 'none',
        standardCost: 8.99,
        preferredSupplierId: suppliers[1].id,
        storageWarehouseId: warehouses[0].id,
        storageLocationId: locations[0].id,
        activeConcentration: 1.0,
        density: 0.8,
        specVersion: 'current',
      },
    }),
  ]);

  items.forEach((i) => console.log(`  Item: ${i.code} - ${i.name} (${i.type})`));

  console.log('\n=== B2 Master Data Seed Complete ===');
  console.log('Run: `npm run seed` to populate development database');
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error('Seed failed:', e);
    await prisma.$disconnect();
    process.exit(1);
  });