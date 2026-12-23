<script>
  let { name, size = 20 } = $props()
  const P = {
    flag: '<path d="M5 21V4h13l-3 4.500L18 13H5"/>', trophy: '<path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H3.500c0 3.500 1.500 5 3.800 5M17 6h3.500c0 3.500-1.500 5-3.800 5M12 15v3M8 20.500h8M9.500 18h5v2.500h-5z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.6-4.200 3.800-6.500 8-6.500s7.400 2.300 8 6.500"/>', friends: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.5-3.800 3-6 6.500-6s6 2.200 6.500 6M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2 .8 3.200 2.700 3.500 5.500"/>', shield: '<path d="M12 3 4.500 6v5.500c0 4.500 3 7.700 7.500 9.500 4.500-1.800 7.500-5 7.500-9.500V6z"/>',
    grid: '<path d="M4 4h7v9H4zM13.500 4H20v5h-6.500zM13.500 11.500H20V20h-6.500zM4 15.500h7V20H4z"/>', shame: '<path d="M5 8h14v11H5zM12 8V4M9 4h6M2.500 12v3M21.500 12v3"/><path d="m8 12 2 2m0-2-2 2m6-2 2 2m0-2-2 2"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    out: '<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9"/>', file: '<path d="M12 4v11m-4.500-4 4.500 4.500 4.500-4.500M5 20h14"/>', clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>', arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    drop: '<path d="M12 3s6.500 7 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 10 12 3 12 3z"/>', bell: '<path d="M6 16V10.500a6 6 0 0 1 12 0V16l1.500 2h-15zM10 21h4"/>',
    web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3.800 6 3.800 9s-.8 6-3.800 9c-3-3-3.800-6-3.800-9S9 6 12 3z"/>', crypto: '<circle cx="8" cy="15.500" r="4.500"/><path d="M11.200 12.300 20 3.500M16 7.500l3 3M13.500 10l2 2"/>',
    pwn: '<path d="m4 6 5.500 6L4 18M12 19h8"/>', rev: '<rect x="6.500" y="6.500" width="11" height="11" rx="1.500"/><path d="M10 6.500V3M14 6.500V3M10 21v-3.500M14 21v-3.500M6.500 10H3M6.500 14H3M21 10h-3.500M21 14h-3.500"/>',
    forensics: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="m15.500 15.500 5 5M8 10.500h5"/>', osint: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>', misc: '<path d="m12 3 8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9"/>',
  }
</script>
<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html P[name] ?? P.misc}</svg>
<style>svg { display: block; flex: none; }</style>
