import { fillSlot } from '@/core/slots';
import { bar } from '@/core/ui/bar';
import { useHub } from './state';
import { MapLayer } from './Map';

export { Hub } from './Hub';
export { Moves } from './Moves';
export { WayHub } from './WayHub';
export { PlacePage } from './PlacePage';
export { useHub } from './state';

bar.map = (map) => useHub.setState({ map });
bar.finger = (finger) => useHub.setState({ finger });
bar.drop = () => useHub.setState((s) => ({ drop: s.drop + 1 }));
fillSlot('app.overlay', 'map', MapLayer, { order: 80 });
