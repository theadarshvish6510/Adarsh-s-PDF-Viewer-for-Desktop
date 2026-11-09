const fs = require('fs');
const path = require('path');

const indexPath = path.resolve(__dirname, '../index.html');
let content = fs.readFileSync(indexPath, 'utf8');

console.log('[Patch] Loaded index.html, size:', content.length);

// 1. FIX CATEGORY NAVIGATION CHIPS GETTING CUT OFF
// Update .shortcut-cat-chip CSS to enforce flex-shrink: 0, height: 36px, display: inline-flex, align-items: center
const oldChipCss = `        .shortcut-cat-chip {
            padding: 5px 12px;
            border-radius: 9999px;
            background: var(--md-sys-color-surface-container, rgba(255,255,255,0.04));
            border: 1px solid var(--md-sys-color-outline-variant, rgba(255,255,255,0.12));
            color: var(--md-sys-color-on-surface, #e0e0e0);
            font-size: 11.5px;
            font-weight: 600;
            cursor: pointer;
            white-space: nowrap;
            transition: all 0.15s ease;
            user-select: none;
        }`;

const newChipCss = `        .shortcut-cat-chip {
            padding: 6px 14px;
            border-radius: 9999px;
            background: var(--md-sys-color-surface-container, rgba(255,255,255,0.04));
            border: 1px solid var(--md-sys-color-outline-variant, rgba(255,255,255,0.12));
            color: var(--md-sys-color-on-surface, #e0e0e0);
            font-size: 12px;
            font-weight: 600;
            cursor: pointer;
            white-space: nowrap;
            transition: all 0.15s ease;
            user-select: none;
            flex-shrink: 0 !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            height: 36px !important;
            line-height: normal !important;
            box-sizing: border-box !important;
        }`;

if (content.includes(oldChipCss)) {
  content = content.replace(oldChipCss, newChipCss);
  console.log('[Patch] Updated .shortcut-cat-chip CSS with anti-clipping rules');
} else {
  const oldChipCssCRLF = oldChipCss.replace(/\n/g, '\r\n');
  if (content.includes(oldChipCssCRLF)) {
    content = content.replace(oldChipCssCRLF, newChipCss.replace(/\n/g, '\r\n'));
    console.log('[Patch] Updated .shortcut-cat-chip CSS with anti-clipping rules (CRLF)');
  }
}

// Update the category navigation container to prevent vertical squashing
const oldNavContainer = `<!-- Quick Jump Category Navigation Chips -->
            <div style="display:flex; gap:8px; overflow-x:auto; padding:2px 0 8px 0; margin-bottom:4px; border-bottom:1px solid var(--md-sys-color-outline-variant, rgba(255,255,255,0.08));">`;

const newNavContainer = `<!-- Quick Jump Category Navigation Chips -->
            <div style="display:flex; gap:8px; overflow-x:auto; padding:6px 2px 10px 2px; margin-bottom:6px; border-bottom:1px solid var(--md-sys-color-outline-variant, rgba(255,255,255,0.08)); flex-shrink:0 !important; min-height:50px !important; align-items:center !important; box-sizing:border-box !important;">`;

if (content.includes(oldNavContainer)) {
  content = content.replace(oldNavContainer, newNavContainer);
  console.log('[Patch] Updated quick jump category nav container styling');
} else {
  const oldNavContainerCRLF = oldNavContainer.replace(/\n/g, '\r\n');
  if (content.includes(oldNavContainerCRLF)) {
    content = content.replace(oldNavContainerCRLF, newNavContainer.replace(/\n/g, '\r\n'));
    console.log('[Patch] Updated quick jump category nav container styling (CRLF)');
  }
}

// 2. UPDATE GITHUB ACCOUNT DETAILS & AVATAR DP
// Replace the old GitHub section with accurate details from user's screenshot
content = content.replaceAll('thetilludoggy6510@gmail.com', 'thetilludoggy6510@gmail.com');
content = content.replaceAll('https://github.com/thetilludoggy6510', 'https://github.com/theadarshvish6510');
content = content.replaceAll('github.com/thetilludoggy6510', 'github.com/theadarshvish6510');
content = content.replaceAll('https://avatars.githubusercontent.com/thetilludoggy6510', 'github-avatar.png');

// Update username and display name
const oldProfileCard = `<span style="font-size:15px; font-weight:800; color:var(--md-sys-color-on-surface);" id="github-profile-display">thetilludoggy6510</span>`;
const newProfileCard = `<div style="display:flex; flex-direction:column;"><span style="font-size:16px; font-weight:900; color:var(--md-sys-color-on-surface);">Tillu Sarkar</span><span style="font-size:12px; font-weight:700; color:var(--md-sys-color-primary);" id="github-profile-display">@theadarshvish6510</span></div>`;

if (content.includes(oldProfileCard)) {
  content = content.replace(oldProfileCard, newProfileCard);
  console.log('[Patch] Updated GitHub name and username to Tillu Sarkar / theadarshvish6510');
}

// Update avatar img src with onerror fallback
const oldAvatarImg = `<img id="github-avatar-img" src="github-avatar.png" alt="GitHub Avatar" onerror="this.src='/icon-512.png'" style="width:52px; height:52px; border-radius:50%; border:2px solid var(--md-sys-color-primary); object-fit:cover; box-shadow:0 2px 10px rgba(0,0,0,0.4); flex-shrink:0;">`;
const newAvatarImg = `<img id="github-avatar-img" src="github-avatar.png" alt="Tillu Sarkar Avatar" onerror="this.onerror=null; this.src='https://avatars.githubusercontent.com/theadarshvish6510';" style="width:56px; height:56px; border-radius:50%; border:2.5px solid var(--md-sys-color-primary); object-fit:cover; box-shadow:0 4px 14px rgba(245,0,255,0.3); flex-shrink:0;">`;

if (content.includes(oldAvatarImg)) {
  content = content.replace(oldAvatarImg, newAvatarImg);
  console.log('[Patch] Updated avatar img tag with local DP and online fallback');
}

// Also update input value and default user functions
content = content.replaceAll('value="thetilludoggy6510"', 'value="theadarshvish6510"');
content = content.replaceAll("'thetilludoggy6510'", "'theadarshvish6510'");

fs.writeFileSync(indexPath, content, 'utf8');
console.log('[Patch] Done writing updated index.html');
