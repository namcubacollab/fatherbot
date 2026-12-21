// Biểu tượng ứng dụng: ly cà phê tối giản trên nền kem (vẽ bằng khối, không cần font/emoji).
export function BrandMark({ size }: { size: number }) {
  const u = size / 100;
  return (
    <div style={{ width: size, height: size, background: "#2a1c15", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ position: "relative", width: 56 * u, height: 56 * u, display: "flex" }}>
        <div style={{ position: "absolute", left: 6 * u, top: 14 * u, width: 36 * u, height: 34 * u, background: "#f6f0e6", borderRadius: `${4 * u}px ${4 * u}px ${16 * u}px ${16 * u}px` }} />
        <div style={{ position: "absolute", left: 10 * u, top: 18 * u, width: 28 * u, height: 8 * u, background: "#c8642a", borderRadius: 3 * u }} />
        <div style={{ position: "absolute", left: 38 * u, top: 20 * u, width: 14 * u, height: 16 * u, border: `${4 * u}px solid #f6f0e6`, borderRadius: 9 * u }} />
        <div style={{ position: "absolute", left: 2 * u, top: 50 * u, width: 48 * u, height: 4 * u, background: "#c8642a", borderRadius: 2 * u }} />
      </div>
    </div>
  );
}
