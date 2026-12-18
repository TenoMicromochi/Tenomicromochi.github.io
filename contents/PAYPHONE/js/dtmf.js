// DTMF の音：キー → ファイル名（sound/ui/dtmf/<名前>.mp3）。Node でも動く。
export const DTMF_KEYS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '#'];
export const dtmfFile = (key) => (DTMF_KEYS.includes(key) ? (key === '*' ? 'dtmf_asterisk' : key === '#' ? 'dtmf_sharp' : `dtmf_${key}`) : null);
export const DTMF_FILES = DTMF_KEYS.map(dtmfFile);
export const dtmfUrl = (name) => `sound/ui/dtmf/${name}.mp3`;
