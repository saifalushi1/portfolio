import { type SearchRequest, findMove } from './search.ts';

self.onmessage = ({ data }: MessageEvent<SearchRequest>) => {
  self.postMessage(findMove(data)?.move);
};
