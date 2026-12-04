export default function Scene() {
  return (
    <div className="scene" aria-hidden="true">
      <div className="scene-grid" />
      <div className="voxel-particle" style={{ top: "18%", left: "12%", animationDelay: "0s" }} />
      <div className="voxel-particle gold" style={{ top: "26%", right: "15%", animationDelay: "1.8s" }} />
      <div className="voxel-particle" style={{ top: "64%", left: "18%", animationDelay: "3.2s" }} />
      <div className="voxel-particle gold" style={{ top: "72%", right: "22%", animationDelay: "2.4s" }} />
      <div className="voxel-particle" style={{ top: "42%", left: "82%", animationDelay: "4.1s" }} />
      <div className="scene-vignette" />
    </div>
  );
}
