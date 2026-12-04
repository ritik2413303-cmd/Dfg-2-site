module.exports = {
  content: ["./app/**/*.tsx", "./components/**/*.tsx"],
  theme: {
    extend: {
      colors: {
        ink: "#08070d",
        obsidian: "#110f1b",
        coal: "#171426",
        violet: "#6c35a8",
        amethyst: "#9b5de5",
        ember: "#f59e0b",
        silver: "#c4c7d4"
      },
      fontFamily: {
        display: ["Cinzel", "Georgia", "serif"],
        pixel: ["'Press Start 2P'", "monospace"],
        voxel: ["'Silkscreen'", "monospace"],
        body: ["'Crimson Pro'", "Georgia", "serif"]
      }
    }
  }
};
