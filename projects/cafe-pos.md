# Mộc Café POS (quản lý đơn hàng quán cà phê)

- Mã nguồn: `cafe-pos/` trong repo này (Next.js + Supabase, triển khai Vercel với Root Directory = `cafe-pos`)
- Vai trò: Product Design, UX/UI (vibe code cùng Claude)

## Trạng thái
- 2026-12-21: Bản đầu tiên chạy được: kiosk gọi món trên iPad, quầy pha chế thời gian thực, kho tự trừ theo công thức, thực đơn có giá vốn/biên lãi, báo cáo so sánh hai kỳ. Chế độ Demo (trình duyệt) và Supabase.
- Đã kiểm: luồng đặt món end-to-end trên trình duyệt tự động (iPad ngang/dọc, điện thoại), SQL trên Postgres 16 + PostgREST cục bộ.

## Đang dừng ở đâu
- Chưa tạo project Supabase thật và chưa deploy Vercel (cần tài khoản của Namcuba).
- Chưa thử trên iPad thật (Safari iPadOS).

## Bước tiếp theo
- Tạo Supabase project, chạy `supabase/schema.sql` + `seed.sql`, tắt đăng ký mới, tạo tài khoản nhân viên.
- Import repo vào Vercel, đặt Root Directory `cafe-pos`, thêm 2 biến môi trường.
- Cân nhắc: thanh toán VietQR, in tem ly, phân quyền chủ quán/nhân viên.
