const IOS_USER_AGENT = /iPad|iPhone|iPod/;
const MAC_PLATFORM = 'MacIntel';

/** True on iPhone, iPod and iPad, including iPadOS, which reports itself as a touch-screen Mac. */
export function isIos(nav: Pick<Navigator, 'userAgent' | 'platform' | 'maxTouchPoints'>): boolean {
  return (
    IOS_USER_AGENT.test(nav.userAgent) || (nav.platform === MAC_PLATFORM && nav.maxTouchPoints > 1)
  );
}
