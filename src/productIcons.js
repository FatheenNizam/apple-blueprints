const productIcons = {};

const assignIcons = (iconMap, keys, icon) => {
  keys.forEach((key) => {
    iconMap[key] = icon;
  });
};

assignIcons(productIcons, ["iPhone", "iPhone Pro", "iPhone Air", "iPhone e", "iPhone SE", "iPhone Duo"], "smartphone");
assignIcons(productIcons, ["MacBook", "MacBook Air", "MacBook Pro", "MacBook Neo"], "laptop");
assignIcons(productIcons, ["iPad", "iPad Air", "iPad Pro", "iPad mini"], "tablet");
assignIcons(productIcons, ["Apple Pencil", "Apple Pencil Pro"], "pencil");
assignIcons(
  productIcons,
  ["Magic Keyboard for iPad Pro", "Magic Keyboard", "Magic Keyboard Folio", "Magic Keyboard for iPad Air"],
  "keyboard",
);
assignIcons(productIcons, ["Apple Watch", "Apple Watch Series", "Apple Watch SE", "Apple Watch Ultra"], "watch");
assignIcons(productIcons, ["Siri Remote"], "remote");
assignIcons(productIcons, ["AirPods", "AirPods Pro", "AirPods Max"], "headphones");
assignIcons(productIcons, ["iMac"], "monitor");
assignIcons(productIcons, ["Mac mini", "Mac Pro", "Mac Studio"], "hard-drive");
assignIcons(productIcons, ["Apple TV 4K", "Apple TV HD"], "tv");
assignIcons(productIcons, ["HomePod", "HomePod mini", "Apple HomeView"], "speaker");
assignIcons(productIcons, ["Accessory"], "sparkles");
assignIcons(
  productIcons,
  ["Charging", "MagSafe Duo Charger", "MagSafe Battery Pack", "iPhone Air MagSafe Battery"],
  "plug",
);
assignIcons(productIcons, ["AirTag"], "tag-locator");
assignIcons(productIcons, ["Magic Mouse"], "mouse");
assignIcons(productIcons, ["Magic Trackpad"], "touchpad");
assignIcons(productIcons, ["Studio Display", "Studio Display XDR"], "display");
assignIcons(productIcons, ["Apple Vision Pro"], "goggles");
assignIcons(productIcons, ["Apple Glasses"], "glasses");

export { productIcons };
