import { createHttpClient } from './http';
import { createMockClient } from './mock';
import { createThic3Client } from './thic3';
import type { ApiClient } from './types';

const base = import.meta.env.VITE_API_BASE_URL as string | undefined;
/** VITE_API=mock -> toàn bộ dữ liệu minh họa trong trình duyệt (dev/demo giao diện). */
const useMock = import.meta.env.VITE_API === 'mock';

/**
 * Mặc định (chạy trong THIC3): nối API THIC3 cùng origin (/api) qua adapter thic3.
 * VITE_API_BASE_URL -> backend theo hợp đồng Học vui (http.ts). VITE_API=mock -> mock.
 */
export const api: ApiClient = useMock ? createMockClient() : base ? createHttpClient(base) : createThic3Client();
export const isMockApi = useMock;
export * from './types';
