import HeaderTheme from '@/components/Layout/Dashboard/Header/HeaderTheme'
import { getPreferredTheme } from '@/themes/theme'

export default async function HeaderNotificationNav() {
  return (
    <HeaderTheme currentPreferredTheme={await getPreferredTheme()} />
  )
}
