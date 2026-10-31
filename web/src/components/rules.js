export const req = (v) => (v !== null && v !== undefined && String(v).trim() !== '') || 'Required'
export const positive = (v) => v === null || v === '' || Number(v) > 0 || 'Must be more than 0'
export const nonNegative = (v) => v === null || v === '' || Number(v) >= 0 || 'Cannot be negative'
