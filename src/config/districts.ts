export interface OdishaDistrict {
  id: string;
  name: string;
  state: string;
  country: string;
  isActive: boolean;
  towns: string[];
}

export const ODISHA_DISTRICTS: OdishaDistrict[] = [
  { id: 'angul', name: 'Angul', state: 'Odisha', country: 'India', isActive: true, towns: ['Angul', 'Talcher', 'Athmallik', 'Pallahara'] },
  { id: 'balangir', name: 'Balangir', state: 'Odisha', country: 'India', isActive: true, towns: ['Balangir', 'Titilagarh', 'Patnagarh', 'Kantabanji'] },
  { id: 'balasore', name: 'Balasore', state: 'Odisha', country: 'India', isActive: true, towns: ['Balasore', 'Soro', 'Jaleswar', 'Nilagiri'] },
  { id: 'bargarh', name: 'Bargarh', state: 'Odisha', country: 'India', isActive: true, towns: ['Bargarh', 'Padampur', 'Barpali', 'Attabira'] },
  { id: 'bhadrak', name: 'Bhadrak', state: 'Odisha', country: 'India', isActive: true, towns: ['Bhadrak', 'Dhamnagar', 'Chandbali', 'Basudevpur'] },
  { id: 'boudh', name: 'Boudh', state: 'Odisha', country: 'India', isActive: true, towns: ['Boudh', 'Purunakatak', 'Kantamal'] },
  { id: 'cuttack', name: 'Cuttack', state: 'Odisha', country: 'India', isActive: true, towns: ['Cuttack', 'Choudwar', 'Athagarh', 'Banki', 'Salipur'] },
  { id: 'deogarh', name: 'Deogarh', state: 'Odisha', country: 'India', isActive: true, towns: ['Deogarh', 'Barkote', 'Reamal'] },
  { id: 'dhenkanal', name: 'Dhenkanal', state: 'Odisha', country: 'India', isActive: true, towns: ['Dhenkanal', 'Kamakhyanagar', 'Bhuban', 'Hindol'] },
  { id: 'gajapati', name: 'Gajapati', state: 'Odisha', country: 'India', isActive: true, towns: ['Paralakhemundi', 'Kashinagar', 'Mohana'] },
  { id: 'ganjam', name: 'Ganjam', state: 'Odisha', country: 'India', isActive: true, towns: ['Berhampur', 'Chhatrapur', 'Aska', 'Bhanjanagar', 'Hinjilicut', 'Polasara'] },
  { id: 'jagatsinghpur', name: 'Jagatsinghpur', state: 'Odisha', country: 'India', isActive: true, towns: ['Jagatsinghpur', 'Paradip', 'Tirtol', 'Kujang'] },
  { id: 'jajpur', name: 'Jajpur', state: 'Odisha', country: 'India', isActive: true, towns: ['Jajpur', 'Jajpur Road (Vyasanagar)', 'Chandikhole', 'Dharmasala'] },
  { id: 'jharsuguda', name: 'Jharsuguda', state: 'Odisha', country: 'India', isActive: true, towns: ['Jharsuguda', 'Brajrajnagar', 'Belpahar'] },
  { id: 'kalahandi', name: 'Kalahandi', state: 'Odisha', country: 'India', isActive: true, towns: ['Bhawanipatna', 'Kesinga', 'Dharamgarh', 'Junagarh'] },
  { id: 'kandhamal', name: 'Kandhamal', state: 'Odisha', country: 'India', isActive: true, towns: ['Phulbani', 'Baliguda', 'G. Udayagiri'] },
  { id: 'kendrapara', name: 'Kendrapara', state: 'Odisha', country: 'India', isActive: true, towns: ['Kendrapara', 'Pattamundai', 'Aul', 'Rajnagar'] },
  { id: 'kendujhar', name: 'Kendujhar', state: 'Odisha', country: 'India', isActive: true, towns: ['Kendujhar', 'Barbil', 'Joda', 'Anandapur'] },
  { id: 'khordha', name: 'Khordha', state: 'Odisha', country: 'India', isActive: true, towns: ['Bhubaneswar', 'Khordha', 'Jatni', 'Banapur', 'Balipatna'] },
  { id: 'koraput', name: 'Koraput', state: 'Odisha', country: 'India', isActive: true, towns: ['Koraput', 'Jeypore', 'Sunabeda', 'Damanjodi', 'Kotpad'] },
  { id: 'malkangiri', name: 'Malkangiri', state: 'Odisha', country: 'India', isActive: true, towns: ['Malkangiri', 'Balimela', 'Kalimela'] },
  { id: 'mayurbhanj', name: 'Mayurbhanj', state: 'Odisha', country: 'India', isActive: true, towns: ['Baripada', 'Rairangpur', 'Karanjia', 'Betnoti'] },
  { id: 'nabarangpur', name: 'Nabarangpur', state: 'Odisha', country: 'India', isActive: true, towns: ['Nabarangpur', 'Umerkote', 'Raighar', 'Khatiguda'] },
  { id: 'nayagarh', name: 'Nayagarh', state: 'Odisha', country: 'India', isActive: true, towns: ['Nayagarh', 'Odagaon', 'Daspalla', 'Khandapada', 'Ranpur'] },
  { id: 'nuapada', name: 'Nuapada', state: 'Odisha', country: 'India', isActive: true, towns: ['Nuapada', 'Khariar', 'Khariar Road', 'Komna'] },
  { id: 'puri', name: 'Puri', state: 'Odisha', country: 'India', isActive: true, towns: ['Puri', 'Nimapada', 'Konark', 'Pipili', 'Brahmagiri', 'Satyabadi'] },
  { id: 'rayagada', name: 'Rayagada', state: 'Odisha', country: 'India', isActive: true, towns: ['Rayagada', 'Gunupur', 'Gudari'] },
  { id: 'sambalpur', name: 'Sambalpur', state: 'Odisha', country: 'India', isActive: true, towns: ['Sambalpur', 'Burla', 'Hirakud', 'Kuchinda', 'Rengali'] },
  { id: 'subarnapur', name: 'Subarnapur', state: 'Odisha', country: 'India', isActive: true, towns: ['Sonepur', 'Binika', 'Tarbha', 'Birmaharajpur'] },
  { id: 'sundargarh', name: 'Sundargarh', state: 'Odisha', country: 'India', isActive: true, towns: ['Rourkela', 'Sundargarh', 'Rajgangpur', 'Biramitrapur'] },
];

export const DISTRICT_NAMES = ODISHA_DISTRICTS.map((d) => d.name);

export function getDistrictById(id: string): OdishaDistrict | undefined {
  return ODISHA_DISTRICTS.find((d) => d.id.toLowerCase() === id.toLowerCase());
}

export function getDistrictByName(name: string): OdishaDistrict | undefined {
  return ODISHA_DISTRICTS.find((d) => d.name.toLowerCase() === name.toLowerCase());
}

export function getTownsForDistrict(districtNameOrId: string): string[] {
  const match = ODISHA_DISTRICTS.find(
    (d) => d.id.toLowerCase() === districtNameOrId.toLowerCase() || d.name.toLowerCase() === districtNameOrId.toLowerCase()
  );
  return match ? match.towns : ['Main Town'];
}

export default ODISHA_DISTRICTS;
