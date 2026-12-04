import Workspace from '../workspace';
import {legalMetadata} from '@/lib/seo';
export const metadata=legalMetadata('supplier-terms');

export default function Page(){return <Workspace initialCatalog={[]} initialView="supplier-terms"/>}
