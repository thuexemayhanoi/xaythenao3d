// Vietnamese country names used in the Excel plan -> ISO 3166-1 numeric ids in world-atlas.
export const COUNTRY_IDS = {
  'Ai Cập': ['818'], 'Anh': ['826'], 'Anh – Pháp': ['826', '250'], 'Campuchia': ['116'], 'Canada': ['124'],
  'Chile': ['152'], 'Hà Lan': ['528'], 'Jordan': ['400'], 'Mỹ': ['840'], 'Nhật Bản': ['392'], 'Panama': ['591'],
  'Peru': ['604'], 'Pháp': ['250'], 'Thụy Sĩ': ['756'], 'Trung Quốc': ['156'], 'UAE': ['784'], 'Việt Nam': ['704'],
  'Ý': ['380'], 'Đài Loan': ['158'], 'Đức': ['276'], 'Ả Rập Xê Út': ['682'], 'Ấn Độ': ['356'],
  // Tên đầy đủ / cách viết khác mà kịch bản hay dùng
  'Các Tiểu vương quốc Ả Rập Thống nhất': ['784'], 'Hoa Kỳ': ['840'], 'Vương quốc Anh': ['826'], 'Pháp – Anh': ['250', '826'],
  'Anh và Pháp': ['826', '250'], 'Italia': ['380'], 'Ả Rập Saudi': ['682'], 'Hàn Quốc': ['410'], 'Na Uy': ['578'],
  'Đan Mạch': ['208'], 'Thụy Điển': ['752'], 'Singapore': ['702'], 'Malaysia': ['458'], 'Indonesia': ['360'],
  'Thái Lan': ['764'], 'Lào': ['418'], 'Hy Lạp': ['300'], 'Tây Ban Nha': ['724'], 'Thổ Nhĩ Kỳ': ['792'],
  'Bỉ': ['056'], 'Scotland': ['826'], 'Xcốt-len': ['826'], 'Wales': ['826'], 'Anh Quốc': ['826'], 'Kazakhstan': ['398'], 'Phần Lan': ['246'], 'Nga': ['643'], 'Ba Lan': ['616'], 'Áo': ['040'], 'Brazil': ['076'], 'Úc': ['036'],
  'Mexico': ['484'], 'Ethiopia': ['231'], 'Đan Mạch – Đức': ['208', '276'],
};

// Tìm id theo tên; không khớp đúng thì lấy mọi tên quen thuộc xuất hiện trong chuỗi ("Đảo Phục Sinh, Chile" → Chile).
export function countryIds(name) {
  if (COUNTRY_IDS[name]) return COUNTRY_IDS[name];
  const hits = Object.keys(COUNTRY_IDS).filter(k => name.includes(k)).sort((a, b) => b.length - a.length);
  return hits.length ? COUNTRY_IDS[hits[0]] : null;
}

// Island groups that must appear on any map of Việt Nam.
export const VN_ISLANDS = [
  { name: 'Q.đ. Hoàng Sa (Việt Nam)', lon: 112.0, lat: 16.5 },
  { name: 'Q.đ. Trường Sa (Việt Nam)', lon: 114.0, lat: 10.0 },
];
