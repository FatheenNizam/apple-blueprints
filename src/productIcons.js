const productIcons = {};

const assignIcons = (iconMap, keys, icon) => {
  keys.forEach((key) => {
    iconMap[key] = icon;
  });
};

assignIcons(productIcons, ["iPhone", "iPhone Pro", "iPhone Air", "iPhone e", "iPhone SE", "iPhone Duo"], "mobile_3");
assignIcons(productIcons, ["MacBook", "MacBook Air", "MacBook Pro", "MacBook Neo"], "laptop_mac");
assignIcons(productIcons, ["iPad", "iPad Air", "iPad Pro", "iPad mini"], "tablet");
assignIcons(productIcons, ["Apple Pencil", "Apple Pencil Pro"], "draw");
assignIcons(
  productIcons,
  ["Magic Keyboard for iPad Pro", "Magic Keyboard", "Magic Keyboard Folio", "Magic Keyboard for iPad Air"],
  "keyboard",
);
assignIcons(productIcons, ["Apple Watch", "Apple Watch Series", "Apple Watch SE", "Apple Watch Ultra"], "watch");
assignIcons(productIcons, ["Siri Remote"], "settings_remote");
assignIcons(productIcons, ["AirPods", "AirPods Pro", "AirPods Max"], "headphones");
assignIcons(productIcons, ["iMac"], "desktop_mac");
assignIcons(productIcons, ["Mac mini", "Mac Pro", "Mac Studio"], "storage");
assignIcons(productIcons, ["Apple TV 4K", "Apple TV HD"], "tv_remote");
assignIcons(productIcons, ["HomePod", "HomePod mini", "Apple HomeView"], "speaker");
assignIcons(productIcons, ["Accessory"], "stars");
assignIcons(
  productIcons,
  ["Charging", "MagSafe Duo Charger", "MagSafe Battery Pack", "iPhone Air MagSafe Battery"],
  "charger",
);
assignIcons(productIcons, ["AirTag"], "nest_tag");
assignIcons(productIcons, ["Magic Mouse"], "mouse");
assignIcons(productIcons, ["Magic Trackpad"], "touch_app");
assignIcons(productIcons, ["Studio Display", "Studio Display XDR"], "desktop_windows");
assignIcons(productIcons, ["Apple Vision Pro"], "head_mounted_device");
assignIcons(productIcons, ["Apple Glasses"], "eyeglasses");

const noFillProductLines = new Set([
  "MacBook",
  "MacBook Air",
  "MacBook Pro",
  "iMac",
  "Studio Display",
  "Studio Display XDR",
  "Apple Vision Pro",
  "Apple Glasses",
  "Magic Keyboard for iPad Pro",
  "Apple Pencil",
  "AirTag",
]);

export { productIcons, noFillProductLines };
