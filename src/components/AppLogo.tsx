/** App icon: two fingers tapping on a screen (same drawing as public/icon.svg). */
export default function AppLogo({ size = 48 }: { size?: number }) {
  return <img src="./icon.svg" width={size} height={size} alt="" className="app-logo" />;
}
