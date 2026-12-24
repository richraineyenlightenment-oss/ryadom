import { fillSlot } from '@/core/slots';
import { bar } from '@/core/ui/bar';
import { twist } from './turn';
import { useHub } from './state';
import { MapLayer } from './Map';

export { Hub } from './Hub';
export { Moves } from './Moves';
export { WayHub } from './WayHub';
export { PlacePage } from './PlacePage';
export { useHub } from './state';

bar.useLens = () => useHub((s) => s.lens);
bar.turn = () => twist(1);
bar.map = () => useHub.setState({ map: true });
fillSlot('app.overlay', 'map', MapLayer, { order: 80 });
