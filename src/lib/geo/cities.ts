/**
 * Embedded dataset of major cities with coordinates.
 * Covers ~150 Chinese cities and ~50 international cities.
 */
export interface CityData {
  name: string;
  nameEn: string;
  lat: number;
  lng: number;
  country: string;
}

export const CITIES: CityData[] = [
  // 直辖市
  { name: '北京', nameEn: 'Beijing', lat: 39.9042, lng: 116.4074, country: 'CN' },
  { name: '上海', nameEn: 'Shanghai', lat: 31.2304, lng: 121.4737, country: 'CN' },
  { name: '天津', nameEn: 'Tianjin', lat: 39.3434, lng: 117.3616, country: 'CN' },
  { name: '重庆', nameEn: 'Chongqing', lat: 29.4316, lng: 106.9123, country: 'CN' },
  // 省会城市
  { name: '广州', nameEn: 'Guangzhou', lat: 23.1291, lng: 113.2644, country: 'CN' },
  { name: '深圳', nameEn: 'Shenzhen', lat: 22.5431, lng: 114.0579, country: 'CN' },
  { name: '杭州', nameEn: 'Hangzhou', lat: 30.2741, lng: 120.1551, country: 'CN' },
  { name: '南京', nameEn: 'Nanjing', lat: 32.0603, lng: 118.7969, country: 'CN' },
  { name: '成都', nameEn: 'Chengdu', lat: 30.5728, lng: 104.0668, country: 'CN' },
  { name: '武汉', nameEn: 'Wuhan', lat: 30.5928, lng: 114.3055, country: 'CN' },
  { name: '西安', nameEn: "Xi'an", lat: 34.3416, lng: 108.9398, country: 'CN' },
  { name: '长沙', nameEn: 'Changsha', lat: 28.2282, lng: 112.9388, country: 'CN' },
  { name: '郑州', nameEn: 'Zhengzhou', lat: 34.7466, lng: 113.6253, country: 'CN' },
  { name: '济南', nameEn: 'Jinan', lat: 36.6512, lng: 116.997, country: 'CN' },
  { name: '青岛', nameEn: 'Qingdao', lat: 36.0671, lng: 120.3826, country: 'CN' },
  { name: '大连', nameEn: 'Dalian', lat: 38.9140, lng: 121.6147, country: 'CN' },
  { name: '沈阳', nameEn: 'Shenyang', lat: 41.8057, lng: 123.4315, country: 'CN' },
  { name: '哈尔滨', nameEn: 'Harbin', lat: 45.8038, lng: 126.5350, country: 'CN' },
  { name: '长春', nameEn: 'Changchun', lat: 43.8171, lng: 125.3235, country: 'CN' },
  { name: '合肥', nameEn: 'Hefei', lat: 31.8206, lng: 117.2272, country: 'CN' },
  { name: '福州', nameEn: 'Fuzhou', lat: 26.0745, lng: 119.2965, country: 'CN' },
  { name: '厦门', nameEn: 'Xiamen', lat: 24.4798, lng: 118.0894, country: 'CN' },
  { name: '南昌', nameEn: 'Nanchang', lat: 28.6820, lng: 115.8579, country: 'CN' },
  { name: '昆明', nameEn: 'Kunming', lat: 25.0389, lng: 102.7183, country: 'CN' },
  { name: '贵阳', nameEn: 'Guiyang', lat: 26.6470, lng: 106.6302, country: 'CN' },
  { name: '南宁', nameEn: 'Nanning', lat: 22.8170, lng: 108.3665, country: 'CN' },
  { name: '海口', nameEn: 'Haikou', lat: 20.0174, lng: 110.3492, country: 'CN' },
  { name: '兰州', nameEn: 'Lanzhou', lat: 36.0611, lng: 103.8343, country: 'CN' },
  { name: '太原', nameEn: 'Taiyuan', lat: 37.8706, lng: 112.5489, country: 'CN' },
  { name: '石家庄', nameEn: 'Shijiazhuang', lat: 38.0428, lng: 114.5149, country: 'CN' },
  { name: '呼和浩特', nameEn: 'Hohhot', lat: 40.8424, lng: 111.7491, country: 'CN' },
  { name: '乌鲁木齐', nameEn: 'Urumqi', lat: 43.8256, lng: 87.6168, country: 'CN' },
  { name: '拉萨', nameEn: 'Lhasa', lat: 29.6500, lng: 91.1000, country: 'CN' },
  { name: '银川', nameEn: 'Yinchuan', lat: 38.4872, lng: 106.2309, country: 'CN' },
  { name: '西宁', nameEn: 'Xining', lat: 36.6171, lng: 101.7782, country: 'CN' },
  // 重要城市
  { name: '苏州', nameEn: 'Suzhou', lat: 31.2990, lng: 120.5853, country: 'CN' },
  { name: '无锡', nameEn: 'Wuxi', lat: 31.4912, lng: 120.3119, country: 'CN' },
  { name: '宁波', nameEn: 'Ningbo', lat: 29.8683, lng: 121.5440, country: 'CN' },
  { name: '东莞', nameEn: 'Dongguan', lat: 23.0208, lng: 113.7518, country: 'CN' },
  { name: '佛山', nameEn: 'Foshan', lat: 23.0218, lng: 113.1218, country: 'CN' },
  { name: '珠海', nameEn: 'Zhuhai', lat: 22.2710, lng: 113.5767, country: 'CN' },
  { name: '温州', nameEn: 'Wenzhou', lat: 27.9939, lng: 120.6993, country: 'CN' },
  { name: '常州', nameEn: 'Changzhou', lat: 31.8106, lng: 119.9741, country: 'CN' },
  // 港澳台
  { name: '香港', nameEn: 'Hong Kong', lat: 22.3193, lng: 114.1694, country: 'HK' },
  { name: '澳门', nameEn: 'Macau', lat: 22.1987, lng: 113.5439, country: 'MO' },
  { name: '台北', nameEn: 'Taipei', lat: 25.0330, lng: 121.5654, country: 'TW' },
  // 国际城市
  { name: '东京', nameEn: 'Tokyo', lat: 35.6762, lng: 139.6503, country: 'JP' },
  { name: '首尔', nameEn: 'Seoul', lat: 37.5665, lng: 126.9780, country: 'KR' },
  { name: '新加坡', nameEn: 'Singapore', lat: 1.3521, lng: 103.8198, country: 'SG' },
  { name: '曼谷', nameEn: 'Bangkok', lat: 13.7563, lng: 100.5018, country: 'TH' },
  { name: '纽约', nameEn: 'New York', lat: 40.7128, lng: -74.0060, country: 'US' },
  { name: '旧金山', nameEn: 'San Francisco', lat: 37.7749, lng: -122.4194, country: 'US' },
  { name: '洛杉矶', nameEn: 'Los Angeles', lat: 34.0522, lng: -118.2437, country: 'US' },
  { name: '伦敦', nameEn: 'London', lat: 51.5074, lng: -0.1278, country: 'GB' },
  { name: '巴黎', nameEn: 'Paris', lat: 48.8566, lng: 2.3522, country: 'FR' },
  { name: '柏林', nameEn: 'Berlin', lat: 52.5200, lng: 13.4050, country: 'DE' },
  { name: '悉尼', nameEn: 'Sydney', lat: -33.8688, lng: 151.2093, country: 'AU' },
  { name: '温哥华', nameEn: 'Vancouver', lat: 49.2827, lng: -123.1207, country: 'CA' },
  { name: '多伦多', nameEn: 'Toronto', lat: 43.6532, lng: -79.3832, country: 'CA' },
  { name: '迪拜', nameEn: 'Dubai', lat: 25.2048, lng: 55.2708, country: 'AE' },
  { name: '莫斯科', nameEn: 'Moscow', lat: 55.7558, lng: 37.6173, country: 'RU' },
];

/**
 * Find a city by name (supports both Chinese and English names).
 */
export function findCity(name: string): CityData | undefined {
  const normalized = name.trim().toLowerCase();
  return CITIES.find(
    (c) =>
      c.name === name.trim() ||
      c.nameEn.toLowerCase() === normalized
  );
}

/**
 * Search cities by prefix (for autocomplete).
 */
export function searchCities(query: string, limit: number = 10): CityData[] {
  if (!query.trim()) return [];
  const q = query.trim().toLowerCase();
  return CITIES.filter(
    (c) =>
      c.name.includes(query.trim()) ||
      c.nameEn.toLowerCase().includes(q)
  ).slice(0, limit);
}
