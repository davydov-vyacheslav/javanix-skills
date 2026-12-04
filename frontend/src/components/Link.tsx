import { Link as WidgetLink, type LinkProps } from '@davydov-vyacheslav/widgets'
import { navigate } from '../router'

/** In-app link of this app: the widgets `Link` wired to the app's router. */
export function Link(props: Omit<LinkProps, 'onNavigate'>) {
  return <WidgetLink {...props} onNavigate={navigate} />
}
