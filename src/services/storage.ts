import AsyncStorage from "@react-native-async-storage/async-storage";
import { createDeviceStore } from "../domain/deviceStore";
const store = createDeviceStore(AsyncStorage);
export const load = store.load;
export const persist = store.persist;
