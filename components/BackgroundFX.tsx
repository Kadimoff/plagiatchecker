export function BackgroundFX() {
  return (
    <div aria-hidden="true" className="fx-layer">
      {/* Grid overlay */}
      <div
        className="absolute inset-0 opacity-[0.5]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(16,185,129,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(16,185,129,0.025) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
          maskImage: "radial-gradient(circle at 50% 30%, black, transparent 80%)",
          WebkitMaskImage: "radial-gradient(circle at 50% 30%, black, transparent 80%)"
        }}
      />
      {/* Orbs */}
      <div className="absolute -left-[8%] -top-[12%] h-[520px] w-[520px] animate-float rounded-full bg-accent/15 blur-[120px]" />
      <div
        className="absolute -right-[6%] top-[30%] h-[420px] w-[420px] rounded-full bg-cyan/10 blur-[120px]"
        style={{ animation: "float 20s ease-in-out infinite reverse" }}
      />
      <div className="absolute bottom-[5%] left-[35%] h-[320px] w-[320px] rounded-full bg-violet/10 blur-[120px] animate-float" />
    </div>
  );
}
