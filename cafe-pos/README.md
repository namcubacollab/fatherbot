# Mộc Café · Quản lý đơn hàng cho quán cà phê

Một hệ thống cho cả quán, chạy trên trình duyệt:

![Màn gọi món trên iPad](docs/kiosk-menu.png)
![Báo cáo so sánh hai kỳ](docs/reports.png)

| Màn hình | Ai dùng | Làm gì |
|---|---|---|
| `/kiosk` | Khách, trên iPad | Chọn món, size, độ ngọt, đá, topping, ghi chú. Món hết nguyên liệu tự khoá, món sắp hết báo "Chỉ còn N". Nhận số thứ tự. Bỏ đi giữa chừng thì sau 75 giây tự hỏi, 15 giây sau tự huỷ. |
| `/orders` | Pha chế | Ba cột Đơn mới → Đang pha → Chờ lấy. Chuông báo đơn mới, đếm phút chờ (vàng ≥ 6, đỏ ≥ 10), đọc số gọi khách bằng loa, đánh dấu đã thu tiền, huỷ đơn (hoàn kho). |
| `/kiosk?source=counter` | Thu ngân | Tạo đơn tại quầy, đơn được tính là đã thu tiền. |
| `/inventory` | Chủ quán | Tồn kho so với ngưỡng, dự báo đủ dùng bao nhiêu ngày (theo mức bán 7 ngày), nhập hàng, hao hụt, kiểm kê, lịch sử nhập xuất, danh sách cần nhập để gửi nhà cung cấp. |
| `/menu` | Chủ quán | Sửa món, giá, size, topping, công thức. Giá vốn và biên lãi gộp tính tự động. Ẩn món khỏi iPad. |
| `/reports` | Chủ quán | So sánh hai kỳ: hôm nay với hôm qua (cắt cùng giờ cho công bằng), cùng thứ tuần trước, 7 ngày, tháng, hoặc tuỳ chọn. KPI, biểu đồ theo giờ/ngày, từng món, cơ cấu nhóm, và nhận định tự động. |
| `/settings` | Chủ quán | Mã QR để iPad mở nhanh, hướng dẫn khoá iPad, dữ liệu mẫu. |

## Hai chế độ dữ liệu

- **Demo** (không cấu hình gì): dữ liệu mẫu 63 ngày lưu trong trình duyệt. Các tab cùng trình duyệt đồng bộ với nhau. Dùng để xem thử.
- **Supabase** (khi có biến môi trường): mọi thiết bị dùng chung dữ liệu, cập nhật thời gian thực. Giá, topping và tồn kho được tính lại trên máy chủ trong hàm `place_order`, khách không thể sửa giá hay đặt vượt tồn kho; hai iPad đặt cùng lúc không làm kho âm.

## Chạy trên máy

```bash
npm install
npm run dev
```

Mở http://localhost:3000.

## Triển khai thật: GitHub → Supabase → Vercel

### 1. Supabase
1. Tạo project tại supabase.com (chọn vùng Singapore cho gần Việt Nam).
2. SQL Editor: chạy toàn bộ `supabase/schema.sql`, rồi `supabase/seed.sql` (thực đơn mẫu, sửa sau trong app).
3. Authentication → Sign In / Providers: **tắt "Allow new users to sign up"**. Mọi tài khoản đăng nhập đều là nhân viên có toàn quyền, nên chỉ chủ quán được tạo tài khoản.
4. Authentication → Users → Add user: tạo tài khoản cho nhân viên (email + mật khẩu).
5. Project Settings → API: lấy `Project URL` và `anon public key`.

### 2. Vercel
1. Import repo GitHub này.
2. **Root Directory: `cafe-pos`** (ứng dụng nằm trong thư mục con).
3. Environment Variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Deploy. Vào `/settings` đăng nhập, có thể bấm "Nạp lịch sử mẫu" để thử báo cáo (chỉ nên làm trên project thử).

### 3. iPad
Vào `/settings` trên máy tính, dùng Camera iPad quét mã QR → Safari → Chia sẻ → Thêm vào Màn hình chính → bật Truy cập được hướng dẫn (Guided Access) để khoá iPad trong ứng dụng.

## Cấu trúc mã

```
src/lib/domain.ts        Logic giá, công thức, tồn kho (dùng chung)
src/lib/report.ts        Chia kỳ, so sánh, nhận định tự động
src/lib/seed.ts          Dữ liệu mẫu (thực đơn, kho, lịch sử)
src/lib/store/local.ts   Kho dữ liệu chế độ Demo (localStorage)
src/lib/store/supabase.ts Kho dữ liệu Supabase (+ realtime)
supabase/schema.sql      Bảng, RLS, hàm place_order / set_order_status / adjust_stock / get_menu
supabase/seed.sql        Sinh từ seed.ts: npm run gen:seed
```

## Giới hạn hiện tại
- Chưa tích hợp thanh toán (VietQR, máy POS) và in hoá đơn/tem ly: nhân viên xác nhận "đã thu" bằng tay.
- Mọi tài khoản đăng nhập có cùng quyền (chưa phân quyền chủ quán / nhân viên).
- Báo cáo tính trên trình duyệt từ dữ liệu đơn; với hàng chục nghìn đơn mỗi tháng nên chuyển sang hàm tổng hợp SQL.
- Giá vốn của đơn cũ được chốt lúc bán; công thức đổi sau đó không làm thay đổi báo cáo cũ.
