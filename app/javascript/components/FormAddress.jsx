import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Input } from 'antd';
import { EnterOutlined, ReloadOutlined } from '@ant-design/icons';
import {
  addressesFromPosition,
  addressesFromText,
  addressResultName,
  addressResultKey,
  addressResultToAddressObject,
} from './Geocoding';
import { HintTabs, getInitialCenter } from './GeoHints';

function addressToMarker(address, onSelect) {
  const addressObject = addressResultToAddressObject(address);
  return {
    latitude: addressObject.latitude,
    longitude: addressObject.longitude,
    tooltip: (
      <>
        {addressResultName(address)}
      </>
    ),
    popup: <EnterOutlined onClick={() => onSelect(address)} />,
  };
}

function AddressHints({ onSelect, referFrom = null }) {
  const [currentCenter, setCurrentCenter] = useState(getInitialCenter(referFrom));
  const [addresses, setAddresses] = useState([]);

  const loadHintsByPosition = () => {
    referFrom.related.addresses.forEach((address) => {
      if ((address.latitude != null) && (address.longitude != null)) {
        addressesFromPosition(
          currentCenter.latitude,
          currentCenter.longitude,
          (a) => setAddresses(a),
        );
      }
    });
  };

  const loadHintsByText = (query) => {
    addressesFromText(
      query,
      (a) => setAddresses(a),
    );
  };

  const listHints = addresses.map((address) => ({
    hint: address,
    key: addressResultKey(address),
    text: addressResultName(address),
  }));
  const mapHints = addresses.map((address) => addressToMarker(address, onSelect));
  return (
    <>
      <ReloadOutlined
        onClick={() => loadHintsByPosition()}
      />
      <Input.Search placeholder="fritext" onSearch={(query) => loadHintsByText(query)} />
      <HintTabs
        onSelect={onSelect}
        referFrom={referFrom}
        setCurrentCenter={setCurrentCenter}
        listHints={listHints}
        mapHints={mapHints}
      />
    </>
  );
}
AddressHints.propTypes = {
  referFrom: PropTypes.shape(),
  onSelect: PropTypes.func.isRequired,
};

function AddressFields({
  onChange,
  object: address = {
    street: null,
    town: null,
    zipcode: null,
    parish: null,
    country: null,
    latitude: null,
    longitude: null,
    source: null,
  },
}) {
  return (
    <table>
      <tbody>
        <tr>
          <td>
            Gata:
          </td>
          <td aria-label="street">
            <Input
              value={address.street}
              onChange={(event) => {
                const newAddress = {
                  ...address,
                  street: event.target.value,
                };
                onChange({ address: newAddress });
              }}
            />
          </td>
        </tr>
        <tr>
          <td>
            Postort:
          </td>
          <td aria-label="town">
            <Input
              value={address.town}
              onChange={(event) => {
                const newAddress = {
                  ...address,
                  town: event.target.value,
                };
                onChange({ address: newAddress });
              }}
            />
          </td>
        </tr>
        <tr>
          <td>
            Postnummer:
          </td>
          <td aria-label="zipcode">
            <Input
              value={address.zipcode}
              onChange={(event) => {
                const newAddress = {
                  ...address,
                  zipcode: event.target.value,
                };
                onChange({ address: newAddress });
              }}
            />
          </td>
        </tr>
        <tr>
          <td>
            Församling:
          </td>
          <td aria-label="parish">
            <Input
              value={address.parish}
              onChange={(event) => {
                const newAddress = {
                  ...address,
                  parish: event.target.value,
                };
                onChange({ address: newAddress });
              }}
            />
          </td>
        </tr>
        <tr>
          <td>
            Land:
          </td>
          <td aria-label="country">
            <Input
              value={address.country}
              onChange={(event) => {
                const newAddress = {
                  ...address,
                  country: event.target.value,
                };
                onChange({ address: newAddress });
              }}
            />
          </td>
        </tr>
        <tr>
          <td>
            Latitud:
          </td>
          <td aria-label="latitude">
            <Input
              value={address.latitude}
              onChange={(event) => {
                const newAddress = {
                  ...address,
                  latitude: event.target.value,
                };
                onChange({ address: newAddress });
              }}
            />
          </td>
        </tr>
        <tr>
          <td>
            Longitud:
          </td>
          <td aria-label="longitude">
            <Input
              value={address.longitude}
              onChange={(event) => {
                const newAddress = {
                  ...address,
                  longitude: event.target.value,
                };
                onChange({ address: newAddress });
              }}
            />
          </td>
        </tr>
        <tr>
          <td>
            Källa:
          </td>
          <td aria-label="source">
            <Input
              value={address.source}
              onChange={(event) => {
                const newAddress = {
                  ...address,
                  source: event.target.value,
                };
                onChange({ address: newAddress });
              }}
            />
          </td>
        </tr>
      </tbody>
    </table>
  );
}
AddressFields.propTypes = {
  onChange: PropTypes.func.isRequired,
  object: PropTypes.shape(),
};

class FormAddress extends React.Component {
  constructor(props) {
    super(props);
    const { object: address } = props;
    this.state = { address };
  }

  componentDidUpdate(prevProps, _prevState) {
    const { object } = this.props;
    if (prevProps.object !== object) {
      this.setState({ address: object });
    }
  }

  render() {
    const { onChange, referFrom, noHints } = this.props;
    const { address } = this.state;

    return (
      <table>
        <tbody>
          <tr>
            <td aria-label="address">
              <AddressFields
                onChange={(value) => {
                  this.setState(value);
                  onChange(value);
                }}
                object={address}
              />
            </td>
            { !noHints
              && (
                <td aria-label="hints" valign="top">
                  <AddressHints
                    referFrom={referFrom}
                    onSelect={(object) => {
                      const { address: prevAddress } = this.state;
                      const addressObject = addressResultToAddressObject(object);
                      const newAddress = { ...prevAddress, ...addressObject };
                      onChange({ address: newAddress });
                      this.setState({ address: newAddress });
                    }}
                  />
                </td>
              )}
          </tr>
        </tbody>
      </table>
    );
  }
}
FormAddress.propTypes = {
  onChange: PropTypes.func.isRequired,
  object: PropTypes.shape(),
  referFrom: PropTypes.shape(),
  noHints: PropTypes.bool,
};
FormAddress.defaultProps = {
  object: {
    street: null,
    town: null,
    zipcode: null,
    parish: null,
    country: null,
    latitude: null,
    longitude: null,
    source: null,
  },
  referFrom: null,
  noHints: false,
};

export default FormAddress;
