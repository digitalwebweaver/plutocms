import { describe, expect, it } from 'vitest';
import { ImportError, parseImportDate, readRoster, toRawRows } from '../../src/server/services/member-import';
import { makeXlsx } from '../fixtures/xlsx';

describe('parseImportDate', () => {
  it.each([
    ['15/08/2024', '2024-08-15'],
    ['5/1/2024', '2024-01-05'],
    ['15-08-2024', '2024-08-15'],
    ['15.08.2024', '2024-08-15'],
    ['2024-08-15', '2024-08-15'],
    ['', ''],
    ['  ', ''],
  ])('%s → %s', (v, out) => expect(parseImportDate(v)).toBe(out));

  it.each(['31/02/2024', '2024-13-01', '08/15/2024', 'yesterday', '15/08/24'])('%s is invalid', (v) =>
    expect(parseImportDate(v)).toBeNull(),
  );
});

describe('toRawRows', () => {
  it('maps header aliases, skips blank rows, keeps spreadsheet line numbers', () => {
    const rows = toRawRows([
      [],
      ['Full Name', 'Company', 'E-mail', 'Phone', 'Registration date'],
      ['Riya Shah', 'Shah Interiors', 'riya@x.in', '98250 11111', '01/04/2024'],
      ['', '', '', '', ''],
      ['Kunal Rao', 'Rao Traders', 'kunal@x.in', '', ''],
    ]);
    expect(rows).toEqual([
      expect.objectContaining({
        line: 3,
        name: 'Riya Shah',
        businessName: 'Shah Interiors',
        mobile: '98250 11111',
        joinedOn: '01/04/2024',
      }),
      expect.objectContaining({ line: 5, name: 'Kunal Rao', email: 'kunal@x.in', category: '' }),
    ]);
  });

  it('needs Name, Business name and Email columns', () => {
    expect(() =>
      toRawRows([
        ['Name', 'Email'],
        ['a', 'b'],
      ]),
    ).toThrow(/Business name/);
  });

  it('rejects a header with no rows', () => {
    expect(() => toRawRows([['Name', 'Business name', 'Email']])).toThrow(ImportError);
  });
});

describe('readRoster', () => {
  const grid = [
    ['Name', 'Business name', 'Email'],
    ['Meera "M" Shah', 'Shah, Sons & Co', 'meera@x.in'],
  ];

  it('reads CSV with quotes, commas and a BOM', async () => {
    const csv = '﻿Name,Business name,Email\r\n"Meera ""M"" Shah","Shah, Sons & Co",meera@x.in\r\n';
    expect(await readRoster('roster.CSV', new TextEncoder().encode(csv))).toEqual(grid);
  });

  it('reads XLSX', async () => {
    expect(await readRoster('roster.xlsx', makeXlsx(grid))).toEqual(grid);
  });

  it('refuses a renamed non-Excel file and other types', async () => {
    await expect(readRoster('x.xlsx', new TextEncoder().encode('Name,Email'))).rejects.toThrow(ImportError);
    await expect(readRoster('x.pdf', new Uint8Array([1]))).rejects.toThrow('Upload a .csv or .xlsx file.');
    await expect(readRoster('x.csv', new Uint8Array())).rejects.toThrow('The file is empty.');
  });
});
