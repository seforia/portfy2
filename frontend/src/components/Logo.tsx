import logo from '../data/img/portfy_logo.png';

export function Logo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className={`flex-shrink-0 overflow-hidden rounded-xl ${collapsed ? 'h-[72px] w-[72px]' : 'h-24 w-24'}`}>
        <img src={logo} alt="Portfy" className="h-full w-full object-cover" />
      </div>
      {!collapsed && (
        <div className="flex flex-col justify-center">
          <span className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-300">
            Trading Platform
          </span>
        </div>
      )}
    </div>
  );
}
