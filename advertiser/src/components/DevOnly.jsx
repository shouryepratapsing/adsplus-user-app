import React from 'react';
import { SHOW_DEBUG } from '../lib/debug.js';

export default function DevOnly({ children }) {
  return SHOW_DEBUG ? children : null;
}
