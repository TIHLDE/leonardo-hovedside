import { Autocomplete as AutocompletePrimitive } from "@base-ui/react";

import {
    ComboboxCollection,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxInput,
    ComboboxItem,
    ComboboxList,
} from "#/components/ui/combobox";

const Autocomplete = AutocompletePrimitive.Root;

const AutocompleteInput = ComboboxInput;
const AutocompleteContent = ComboboxContent;
const AutocompleteList = ComboboxList;
const AutocompleteItem = ComboboxItem;
const AutocompleteCollection = ComboboxCollection;
const AutocompleteEmpty = ComboboxEmpty;

export {
    Autocomplete,
    AutocompleteCollection,
    AutocompleteContent,
    AutocompleteEmpty,
    AutocompleteInput,
    AutocompleteItem,
    AutocompleteList,
};
