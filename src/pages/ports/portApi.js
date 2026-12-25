export const API_URL = '/api/ports';
export const SERVER_STATUS_URL = '/api/server';
export const STORAGE_KEY = 'tl_custom_ports_v1';

export const DEFAULT_PROTOCOL_PORTS = [
  { id: 1, port: 5001, name: 'gps103', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 2, port: 5002, name: 'tk103', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 3, port: 5003, name: 'gl100', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 4, port: 5004, name: 'gl200', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 5, port: 5005, name: 't55', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 6, port: 5006, name: 'xexun', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 7, port: 5007, name: 'totem', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 8, port: 5008, name: 'enfora', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 9, port: 5009, name: 'meiligao', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 10, port: 5010, name: 'trv', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 11, port: 5011, name: 'suntech', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 12, port: 5012, name: 'progress', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 13, port: 5013, name: 'h02', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 14, port: 5014, name: 'jt600', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 15, port: 5015, name: 'jt808', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 16, port: 5016, name: 'v680', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 17, port: 5017, name: 'pt502', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 18, port: 5018, name: 'tr20', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 19, port: 5019, name: 'navis', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 20, port: 5020, name: 'meitrack', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 21, port: 5021, name: 'skypatrol', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 22, port: 5022, name: 'gt02', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 23, port: 5023, name: 'gt06', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 24, port: 5024, name: 'megastek', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 25, port: 5025, name: 'navigil', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 26, port: 5026, name: 'gpsgate', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 27, port: 5027, name: 'teltonika', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 28, port: 5028, name: 'mta6', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 29, port: 5029, name: 'tzone', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 30, port: 5030, name: 'tlt2h', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 31, port: 5031, name: 'taip', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 32, port: 5032, name: 'wondex', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 33, port: 5033, name: 'cellocator', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 34, port: 5034, name: 'galileo', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 35, port: 5035, name: 'ywt', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 36, port: 5037, name: 'intellitrac', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 37, port: 5038, name: 'gpsmta', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 38, port: 5039, name: 'wialon', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 39, port: 5040, name: 'carscop', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 40, port: 5041, name: 'apel', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 41, port: 5042, name: 'manpower', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 42, port: 5043, name: 'globalsat', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 43, port: 5044, name: 'atrack', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 44, port: 5045, name: 'pt3000', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 45, port: 5046, name: 'ruptela', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 46, port: 5047, name: 'topflytech', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 47, port: 5048, name: 'laipac', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 48, port: 5049, name: 'aplicom', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 49, port: 5050, name: 'gotop', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 50, port: 5051, name: 'sanav', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 51, port: 5052, name: 'gator', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 52, port: 5053, name: 'noran', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 53, port: 5054, name: 'm2m', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 54, port: 5055, name: 'osmand', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 55, port: 5056, name: 'easytrack', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 56, port: 5057, name: 'gpsmarker', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 57, port: 5058, name: 'khd', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 58, port: 5059, name: 'piligrim', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 59, port: 5060, name: 'stl060', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 60, port: 5061, name: 'cartrack', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 61, port: 5062, name: 'minifinder', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 62, port: 5063, name: 'haicom', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 63, port: 5064, name: 'eelink', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 64, port: 5065, name: 'box', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 65, port: 5066, name: 'freedom', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 66, port: 5067, name: 'telic', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 67, port: 5068, name: 'trackbox', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 68, port: 5069, name: 'visiontek', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 69, port: 5070, name: 'orion', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 70, port: 5071, name: 'riti', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 71, port: 5072, name: 'ulbotech', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 72, port: 5073, name: 'tramigo', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 73, port: 5074, name: 'tr900', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 74, port: 5075, name: 'ardi01', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 75, port: 5076, name: 'xt013', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 76, port: 5077, name: 'autofon', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 77, port: 5078, name: 'gosafe', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 78, port: 5080, name: 'bce', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 79, port: 5081, name: 'xirgo', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 80, port: 5082, name: 'calamp', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 81, port: 5083, name: 'mtx', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 82, port: 5084, name: 'tytan', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 83, port: 5085, name: 'avl301', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 84, port: 5086, name: 'castel', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 85, port: 5087, name: 'mxt', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 86, port: 5088, name: 'cityeasy', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 87, port: 5089, name: 'aquila', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 88, port: 5090, name: 'flextrack', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 89, port: 5091, name: 'blackkite', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 90, port: 5092, name: 'adm', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 91, port: 5093, name: 'watch', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 92, port: 5094, name: 't800x', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 93, port: 5095, name: 'upro', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 94, port: 5096, name: 'auro', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 95, port: 5097, name: 'disha', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 96, port: 5098, name: 'thinkrace', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 97, port: 5099, name: 'pathaway', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 100, port: 5102, name: 'kenji', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 101, port: 5103, name: 'astra', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 102, port: 5104, name: 'homtecs', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 103, port: 5105, name: 'fox', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 104, port: 5106, name: 'gnx', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 105, port: 5107, name: 'arknav', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 106, port: 5108, name: 'supermate', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 107, port: 5109, name: 'appello', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 108, port: 5110, name: 'idpl', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 109, port: 5111, name: 'huasheng', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 110, port: 5112, name: 'granit', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 111, port: 5113, name: 'granit', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 112, port: 5114, name: 'carcell', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 113, port: 5117, name: 'raveon', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 114, port: 5118, name: 'cradlepoint', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 115, port: 5119, name: 'arknavx8', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 116, port: 5120, name: 'autograde', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 117, port: 5121, name: 'oigo', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 118, port: 5122, name: 'jpkorjar', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 119, port: 5123, name: 'cguard', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 120, port: 5124, name: 'fifotrack', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 121, port: 5126, name: 'extremtrac', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 122, port: 5127, name: 'trakmate', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 123, port: 5128, name: 'at2000', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 124, port: 5129, name: 'maestro', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 125, port: 5130, name: 'ais', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 126, port: 5131, name: 'gt30', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 127, port: 5132, name: 'tmg', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 128, port: 5133, name: 'pretrace', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 129, port: 5134, name: 'pricol', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 130, port: 5135, name: 'siwi', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 131, port: 5136, name: 'starlink', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 132, port: 5137, name: 'dmt', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 133, port: 5138, name: 'xt2400', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 134, port: 5139, name: 'dmthttp', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 135, port: 5140, name: 'alematics', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 136, port: 5141, name: 'gps056', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 137, port: 5142, name: 'flexcomm', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 138, port: 5143, name: 'vt200', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 139, port: 5144, name: 'owntracks', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 140, port: 5145, name: 'vtfms', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 141, port: 5146, name: 'tlv', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 142, port: 5147, name: 'esky', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 143, port: 5148, name: 'genx', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 144, port: 5149, name: 'flespi', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 145, port: 5150, name: 'dway', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 146, port: 5151, name: 'recoda', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 147, port: 5152, name: 'oko', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 148, port: 5153, name: 'ivt401', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 149, port: 5154, name: 'sigfox', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 150, port: 5155, name: 't57', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 151, port: 5156, name: 'spot', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 152, port: 5157, name: 'm2c', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 153, port: 5158, name: 'globekeeper', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 154, port: 5159, name: 'opengts', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 155, port: 5160, name: 'cautela', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 156, port: 5161, name: 'continental', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 157, port: 5162, name: 'egts', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 158, port: 5163, name: 'robotrack', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 159, port: 5164, name: 'pt60', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 160, port: 5165, name: 'telemax', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 161, port: 5166, name: 'sabertek', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 162, port: 5167, name: 'retranslator', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 163, port: 5168, name: 'vias', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 164, port: 5169, name: 'eseal', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 165, port: 5170, name: 'freematics', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 166, port: 5171, name: 'avema', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 167, port: 5172, name: 'autotrack', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 168, port: 5173, name: 'tek', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 169, port: 5174, name: 'wristband', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 170, port: 5176, name: 'milesmate', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 171, port: 5177, name: 'anytrek', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 172, port: 5178, name: 'smartsole', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 173, port: 5179, name: 'its', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 174, port: 5180, name: 'xrb28', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 175, port: 5181, name: 'c2stek', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 176, port: 5182, name: 'nyitech', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 177, port: 5183, name: 'neos', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 178, port: 5184, name: 'satsol', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 179, port: 5185, name: 'globalstar', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 180, port: 5186, name: 'sanul', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 181, port: 5187, name: 'minifinder2', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 182, port: 5188, name: 'radar', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 183, port: 5189, name: 'techtlt', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 184, port: 5190, name: 'starcom', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 185, port: 5191, name: 'mictrack', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 186, port: 5192, name: 'plugin', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 187, port: 5193, name: 'leafspy', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 188, port: 5194, name: 'naviset', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 189, port: 5195, name: 'racedynamics', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 190, port: 5196, name: 'rst', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 191, port: 5197, name: 'pt215', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 192, port: 5198, name: 'pacifictrack', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 193, port: 5199, name: 'topin', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 194, port: 5200, name: 'outsafe', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 195, port: 5201, name: 'solarpowered', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 196, port: 5202, name: 'motor', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 197, port: 5203, name: 'omnicomm', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 198, port: 5204, name: 's168', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 199, port: 5205, name: 'vnet', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 200, port: 5206, name: 'blue', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 201, port: 5207, name: 'pst', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 202, port: 5208, name: 'dingtek', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 203, port: 5209, name: 'wli', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 204, port: 5210, name: 'niot', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 205, port: 5211, name: 'portman', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 206, port: 5212, name: 'moovbox', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 207, port: 5213, name: 'futureway', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 208, port: 5214, name: 'polte', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 209, port: 5215, name: 'net', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 210, port: 5216, name: 'mobilogix', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 211, port: 5217, name: 'swiftech', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 212, port: 5218, name: 'iotm', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 213, port: 5219, name: 'dolphin', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 214, port: 5220, name: 'ennfu', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 215, port: 5221, name: 'maxpb', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 216, port: 5222, name: 'startek', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 217, port: 5223, name: 'gs100', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 218, port: 5224, name: 'mavlink2', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 219, port: 5225, name: 'uux', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 220, port: 5226, name: 'r12w', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 221, port: 5227, name: 'flexiblereport', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 222, port: 5228, name: 'thinkpower', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 223, port: 5229, name: 'stb', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 224, port: 5230, name: 'b2316', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 225, port: 5231, name: 'hoopo', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 226, port: 5232, name: 'dualcam', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 227, port: 5233, name: 'xexun2', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 228, port: 5234, name: 'techtocruz', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 229, port: 5235, name: 'flexapi', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 230, port: 5236, name: 'dsf22', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 231, port: 5237, name: 'jido', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 232, port: 5238, name: 'armoli', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 233, port: 5239, name: 'teratrack', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 234, port: 5240, name: 'envotech', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 235, port: 5241, name: 'bstpl', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 236, port: 5242, name: 'thuraya', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 237, port: 5243, name: 'ndtpv6', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 238, port: 5244, name: 'g1rus', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 239, port: 5245, name: 'rftrack', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 240, port: 5246, name: 'vlt', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 241, port: 5247, name: 'transync', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 242, port: 5248, name: 't622iridium', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 243, port: 5249, name: 'pui', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 244, port: 5250, name: 'nto', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 245, port: 5251, name: 'ramac', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 246, port: 5252, name: 'positrex', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 247, port: 5253, name: 'dragino', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 248, port: 5254, name: 'fleetguide', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 249, port: 5255, name: 'valtrack', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 250, port: 5256, name: 'snapper', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 251, port: 5257, name: 'gl601', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 252, port: 5258, name: 'hyn600', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 253, port: 5259, name: 'jmak', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 254, port: 5260, name: 'bws', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 255, port: 5261, name: 'ttnhttp', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 256, port: 5262, name: 'smartcar', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 257, port: 5263, name: 'jt1078', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 258, port: 5264, name: 'xexun3', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 259, port: 5265, name: 'radshid', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false },
  { id: 260, port: 5266, name: 'r16h', active: true, extra: [], childPorts: [], allowInvalidCoordinates: false }
];

const ACTIVE_VALUES = ['true', '1', 'active', 'running', 'listening', 'online', 'enabled'];

const toList = (data) => {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== 'object') return null;
  return data.ports ?? data.data ?? data.items ?? data.list ?? null;
};

const toExtraRows = (extra) => {
  if (Array.isArray(extra)) {
    return extra
      .map((e) => ({
        key: String(e?.key ?? e?.name ?? '').trim(),
        value: String(e?.value ?? '').trim(),
      }))
      .filter((e) => e.key || e.value);
  }
  if (extra && typeof extra === 'object') {
    return Object.entries(extra).map(([key, value]) => ({
      key: String(key).trim(),
      value: String(value ?? '').trim(),
    }));
  }
  return [];
};

const toChildPorts = (children) => {
  if (!Array.isArray(children)) return [];
  return children
    .map((c) => ({
      name: String(c?.name ?? c?.protocol ?? c?.label ?? '').trim(),
      port: Number(c?.port ?? c?.value ?? 0),
    }))
    .filter((c) => c.name || c.port > 0);
};

export const parseList = (data) => {
  const list = toList(data);
  return Array.isArray(list) ? list.map(fromApi) : null;
};

export const fromApi = (item = {}) => {
  const portNum = Number(item.port ?? item.portNumber ?? 0);
  const resolvedName = String(
    item.name ?? item.protocol ?? item.title ?? item.label ?? ''
  ).trim();
  const rawActive = item.active ?? item.enabled ?? item.status;
  const isActive =
    typeof rawActive === 'boolean'
      ? rawActive
      : rawActive == null
        ? portNum > 0
        : ACTIVE_VALUES.includes(String(rawActive).toLowerCase());

  return {
    id: item.id ?? (portNum > 0 ? portNum : resolvedName),
    active: isActive,
    port: portNum,
    name: resolvedName || (portNum > 0 ? `Port ${portNum}` : 'Unnamed'),
    extra: toExtraRows(item.extra ?? item.attributes),
    childPorts: toChildPorts(item.childPorts ?? item.subPorts ?? item.children),
    allowInvalidCoordinates: Boolean(
      item.allowInvalidCoordinates ?? item.allowInvalid ?? false
    ),
  };
};

export const toApi = (item) => ({
  name: item.name,
  protocol: item.name,
  port: Number(item.port),
  active: Boolean(item.active),
  extra: Object.fromEntries(item.extra.map(({ key, value }) => [key, value])),
  childPorts: item.childPorts.map((c) => ({ name: c.name, port: Number(c.port) })),
  subPorts: item.childPorts.map((c) => ({ name: c.name, port: Number(c.port) })),
  allowInvalidCoordinates: Boolean(item.allowInvalidCoordinates),
});

export const readSavedPorts = () => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(fromApi) : null;
  } catch {
    return null;
  }
};

export const writeSavedPorts = (list) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* ignore storage errors */
  }
};