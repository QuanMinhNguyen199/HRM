// Tài sản: icon theo loại và nhãn trạng thái, dùng chung cho màn của Phòng Nhân sự và của người được cấp.
import {
  Camera, DesktopTower, HardDrive, Headphones, IdBadge, Keyboard, Laptop, Monitor, Motorcycle, Mouse, Package, Printer, SimCard, Smartphone, Tablet,
} from '@/lib/icons.js'
import { fold } from '@/lib/format.js'

// Danh mục không có trường loại, nên icon suy từ tên. Loại riêng đứng trước loại chung: "bàn phím laptop" là bàn phím,
// "headphone" là tai nghe. Tên lạ dùng hộp chung. Icon chỉ giúp quét; tên tài sản luôn có chữ bên cạnh.
const KINDS = [
  [/ban phim|keyboard/, Keyboard],
  [/chuot|mouse/, Mouse],
  [/tai nghe|headphone|headset/, Headphones],
  [/may in\b|printer/, Printer],
  [/camera|webcam|may anh/, Camera],
  [/o cung|\bssd\b|\bhdd\b|\busb\b/, HardDrive],
  [/may tinh bang|ipad|tablet/, Tablet],
  [/laptop|macbook|xach tay/, Laptop],
  [/man hinh|monitor/, Monitor],
  [/dien thoai|iphone|smartphone/, Smartphone],
  [/\bsim\b/, SimCard],
  [/^the\b/, IdBadge],
  [/xe may/, Motorcycle],
  [/may tinh|may ban|\bpc\b|desktop/, DesktopTower],
]
export const assetIcon = (name) => KINDS.find(([re]) => re.test(fold(name)))?.[1] ?? Package

export const ASSET_STATUS = { available: { tone: 'info', label: 'Chưa cấp' }, issued: { tone: 'approved', label: 'Đã cấp' }, retired: { tone: 'neutral', label: 'Ngừng dùng' } }
