// Zwalnia pamięć karty graficznej po tym, co znika ze sceny. Rzeczy wspólne dla wielu postaci (userData.shared) zostają.
const drop = (thing) => { if (!thing?.userData.shared) thing?.dispose(); };

export function freeMemory(root) {
  root.traverse(({ geometry, material }) => {
    drop(geometry);
    drop(material?.map);
    drop(material);
  });
  root.removeFromParent();
}
