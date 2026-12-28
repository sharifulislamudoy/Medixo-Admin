// Makes the admin pages installable. Used by the sign-in and dashboard layouts, not the root one:
// suppliers open /supplier on the same site and must not be offered the admin app.
export const installMetadata={manifest:"/manifest.json",applicationName:"Medixo Admin",appleWebApp:{capable:true,title:"Medixo Admin",statusBarStyle:"default" as const},icons:{apple:"/icons/icon-192.png"}};
export const installViewport={themeColor:"#0F9D8F"};
