import { apiUrl } from './Mappings';
import { postRequest } from './Requests';

const addressesFromPosition = (latitude, longitude, callback) => {
  const baseUrl = apiUrl('Address');
  const url = `${baseUrl}/by_position`;

  const data = {
    latitude,
    longitude,
  };
  const handleResponse = (response) => {
    if ('results' in response.data) {
      callback(response.data.results);
    } else {
      callback([]);
    }
  };
  const handleError = (error) => console.error('Geocoding: addressesFromPosition: TODO: Handle error', error);
  postRequest(url, data, handleResponse, handleError);
};

const addressFromPosition = (latitude, longitude, callback) => {
  addressesFromPosition(latitude, longitude, (results) => {
    const postalTownArray = results.filter((entry) => entry.types.includes('postal_town'));
    if (postalTownArray.length > 0) {
      const address = postalTownArray[0].formatted_address;
      callback(address);
    }
  });
};

const addressesFromText = (query, callback) => {
  const baseUrl = apiUrl('Address');
  const url = `${baseUrl}/by_text`;

  const data = {
    query,
  };
  const handleResponse = (response) => {
    if ('results' in response.data) {
      callback(response.data.results);
    } else {
      callback([]);
    }
  };
  const handleError = (error) => console.error('Geocoding: addressesFromText: TODO: Handle error', error);
  postRequest(url, data, handleResponse, handleError);
};

const addressResultName = (address) => address.formatted_address;
const addressResultKey = (address) => address.place_id;

const countriesWithStreetNumbereFirst = [
  'Storbritannien',
  'USA',
];

const addressDataToObject = (addressData) => {
  const address = {
    street: null,
    town: null,
    zipcode: null,
    parish: null,
    country: null,
    source: null,
    latitude: null,
    longitude: null,
  };
  address.latitude = addressData.latitude;
  address.longitude = addressData.longitude;
  let streetNumberFirst = false;
  if (addressData.country) {
    address.country = addressData.country;
    streetNumberFirst = countriesWithStreetNumbereFirst.includes(address.country);
  }
  if (addressData.route) {
    if (addressData.street_number) {
      if (streetNumberFirst) {
        address.street = `${addressData.street_number} ${addressData.route}`;
      } else {
        address.street = `${addressData.route} ${addressData.street_number}`;
      }
    } else {
      address.street = addressData.route;
    }
  }
  if (addressData.postal_town) {
    address.town = addressData.postal_town;
  } else if (addressData.locality) {
    address.town = addressData.locality;
  }
  if (addressData.postal_code) {
    if ((addressData.country === 'USA') && addressData.administrative_area_level_1_short) {
      address.zipcode = `${addressData.administrative_area_level_1_short} ${addressData.postal_code}`;
    } else {
      address.zipcode = addressData.postal_code;
    }
  }

  return address;
};

const addressTypesLong = [
  'country',
  'route',
  'street_number',
  'locality',
  'postal_town',
  'postal_code',
];

const addressTypesShort = [
  'administrative_area_level_1',
];

const addressResultToAddressObject = (result) => {
  const addressData = {};
  addressData.latitude = result.geometry.location.lat;
  addressData.longitude = result.geometry.location.lng;
  result.address_components.forEach((c) => {
    c.types.forEach((t) => {
      if (addressTypesLong.includes(t)) {
        addressData[t] = c.long_name;
      }
      if (addressTypesShort.includes(t)) {
        addressData[`${t}_short`] = c.short_name;
      }
    });
  });

  return addressDataToObject(addressData);
};

const placesFromPosition = (latitude, longitude, includedTypes, callback) => {
  const baseUrl = apiUrl('Establishment');
  const url = `${baseUrl}/by_position`;

  const data = {
    latitude,
    longitude,
    includedTypes,
  };
  const handleResponse = (response) => {
    if ('places' in response.data) {
      callback(response.data.places);
    } else {
      callback([]);
    }
  };
  const handleError = (error) => console.error('Geocoding: placesFromPosition: TODO: Handle error', error);
  postRequest(url, data, handleResponse, handleError);
};

const placesFromText = (query, callback) => {
  const baseUrl = apiUrl('Establishment');
  const url = `${baseUrl}/by_text`;

  const data = {
    query,
  };
  const handleResponse = (response) => {
    if ('places' in response.data) {
      callback(response.data.places);
    } else {
      callback([]);
    }
  };
  const handleError = (error) => console.error('Geocoding: placesFromText: TODO: Handle error', error);
  postRequest(url, data, handleResponse, handleError);
};

const placeResultName = (place) => place.displayName.text;
const placeResultFormattedAddress = (place) => place.formattedAddress;
const placeResultKey = (place) => place.id;

const placeResultType = (place) => {
  if (!place.primaryTypeDisplayName) {
    return undefined;
  }
  return place.primaryTypeDisplayName.text;
};

const placeResultPosition = (place) => ({
  latitude: place.location.latitude,
  longitude: place.location.longitude,
});

const placeResultToAddressObject = (place) => {
  const addressData = {};
  addressData.latitude = place.location.latitude;
  addressData.longitude = place.location.longitude;

  place.addressComponents.forEach((c) => {
    c.types.forEach((t) => {
      if (addressTypesLong.includes(t)) {
        addressData[t] = c.longText;
      }
      if (addressTypesShort.includes(t)) {
        addressData[`${t}_short`] = c.shortText;
      }
    });
  });

  return addressDataToObject(addressData);
};

export {
  addressFromPosition,
  addressesFromPosition,
  addressesFromText,
  addressResultName,
  addressResultKey,
  addressResultToAddressObject,
  placesFromPosition,
  placesFromText,
  placeResultName,
  placeResultType,
  placeResultKey,
  placeResultFormattedAddress,
  placeResultToAddressObject,
  placeResultPosition,
};
