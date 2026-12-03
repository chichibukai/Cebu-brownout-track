import { store } from './utils.js';

export const S = {
  events: [], dates: [], day: null, sel: null, live: true, zoom: 1, hasToday: true,
  updated: 0, stale: false,
  crowd: {}, crowdList: [], crowdNow: 0, crowdAt: 0, crowdWindow: 180, crowdErr: false,
  mine: store.get('mine'), remind: store.get('remind') === '1', notified: {},
};

export const paths = {};

export const view = { status: {} };
