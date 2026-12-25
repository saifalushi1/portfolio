export const piece = (type, classes='') => `<svg class="piece ${classes}" viewBox="0 0 64 64" aria-hidden="true"><use href="#${type}"/></svg>`;
export const symbols = `<svg class="svg-library" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>
<symbol id="pawn" viewBox="0 0 64 64"><circle cx="32" cy="17" r="8"/><path d="M27 26h10l-2 11 7 10H22l7-10zM20 49h24v6H20z"/></symbol>
<symbol id="rook" viewBox="0 0 64 64"><path d="M17 11h7v8h5v-8h6v8h5v-8h7v17l-7 5v14H24V33l-7-5zM20 49h24v6H20z"/></symbol>
<symbol id="bishop" viewBox="0 0 64 64"><circle cx="32" cy="8" r="3"/><path d="M32 13c-7 6-12 11-12 17 0 5 5 8 12 8s12-3 12-8c0-4-2-7-5-10l-8 12-3-3 8-12zM28 39h8l5 8H23zM20 49h24v6H20z"/></symbol>
<symbol id="knight" viewBox="0 0 64 64"><path d="M22 9l8 5c10 0 17 8 17 19v14H23c-1-11 13-15 11-21l-11 8-11-5 8-12zM20 49h29v6H20z"/><circle cx="27" cy="21" r="1.8" fill="var(--eye,#f5f2e9)" stroke="none"/></symbol>
<symbol id="queen" viewBox="0 0 64 64"><path d="M15 20l10 7 7-13 7 13 10-7-9 25H24zM20 49h24v6H20z"/><circle cx="13" cy="17" r="4"/><circle cx="32" cy="10" r="4"/><circle cx="51" cy="17" r="4"/></symbol>
<symbol id="king" viewBox="0 0 64 64"><path d="M29 5h6v6h6v5h-6v7h-6v-7h-6v-5h6zM18 27q14-9 28 0l-6 19H24zM20 49h24v6H20z"/></symbol>
</defs></svg>`;
export const escapeHTML = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
