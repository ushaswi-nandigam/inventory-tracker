import PartyPage from './PartyPage.jsx';

export default function Customers() {
  return (
    <PartyPage
      title="Customers"
      endpoint="/customers"
      entity="Customer"
      extraFields={ [['taxId', 'Tax ID', false]] }
    />
  );
}
