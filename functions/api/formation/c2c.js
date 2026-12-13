import { proxy } from '../../_proxy.js';
export const onRequestGet = (c) => proxy(c, 300);
